import csv
import random
from fastapi import FastAPI
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
from rl_agent import RLAgent
import torch
import json
import os
import uuid

app = FastAPI(title="Offline RL Music Recommendation API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DATASET = []
TRACK_FEATURES = {}

# Global Active Context (Defaults to a fresh profile)
active_user = None
user_state = torch.tensor([0.5, 0.5, 0.5, 0.5, 0.5, 0.5])
genre_points = {}

USERS_DB = "users_data.json"
BLENDS_DB = "blends_data.json"

def load_db():
    if os.path.exists(USERS_DB):
        with open(USERS_DB, "r", encoding="utf-8") as f:
            try:
                db = json.load(f)
                dirty = False
                for user, data in db.items():
                    if "pin" not in data:
                        data["pin"] = "0000"
                        dirty = True
                if dirty:
                    import threading
                    threading.Thread(target=save_db, args=(db,)).start()
                return db
            except:
                return {}
    return {}

def save_db(db):
    with open(USERS_DB, "w", encoding="utf-8") as f:
        json.dump(db, f)

def load_blends():
    if os.path.exists(BLENDS_DB):
        with open(BLENDS_DB, "r", encoding="utf-8") as f:
            try:
                return json.load(f)
            except:
                return {}
    return {}

def save_blends(db):
    with open(BLENDS_DB, "w", encoding="utf-8") as f:
        json.dump(db, f)

def get_track_by_id(track_id):
    for song in DATASET:
        if song["track_id"] == track_id:
            return {"track_id": song["track_id"], "name": song["track_name"], "artist": song["artists"].replace(";", ", "), "genre": song["track_genre"]}
    return None

print("Loading Kaggle Dataset into memory...")
with open("f_dataset.csv", "r", encoding="utf-8") as f:
    reader = csv.DictReader(f)
    for row in reader:
        if "track_id" in row:
            DATASET.append(row)
            try:
                # Extract and normalize the acoustic features for the RL agent
                loudness_norm = (float(row.get("loudness", -30.0)) + 60.0) / 60.0
                TRACK_FEATURES[row["track_id"]] = torch.tensor([
                    float(row.get("danceability", 0.5)),
                    float(row.get("energy", 0.5)),
                    loudness_norm, 
                    float(row.get("speechiness", 0.5)),
                    float(row.get("acousticness", 0.5)),
                    float(row.get("valence", 0.5))
                ])
            except (ValueError, TypeError):
                # Fallback to neutral tensor if data is missing or corrupted
                TRACK_FEATURES[row["track_id"]] = torch.tensor([0.5, 0.5, 0.5, 0.5, 0.5, 0.5])

print("Dataset Loaded. Initializing Deep Q-Network...")

NUM_CANDIDATES = 100
global_rl_agent = RLAgent(state_dim=6, action_dim=NUM_CANDIDATES)

def get_genre_score(genre):
    return genre_points.get(genre, 0.0)

def compute_offline_reward(action: str):
    if action == "skip":
        return -2.0 
    elif action == "like":
        return 3.0  
    elif action == "save":
        return 5.0  
    elif action == "play": 
        return 1.0  
    return 0.0

@app.get("/api/users")
def get_users():
    db = load_db()
    users_list = []
    for username, data in db.items():
        users_list.append({
            "username": username,
            "logo": data.get("logo", 0),
            "songs_listened": len(data.get("interacted_songs", []))
        })
    return users_list

class CreateUserReq(BaseModel):
    username: str
    logo: int
    pin: str

@app.post("/api/users")
def create_user(req: CreateUserReq):
    db = load_db()
    username = req.username.strip()
    if username in db:
        return {"error": "User already exists"}
    
    db[username] = {
        "pin": req.pin,
        "logo": req.logo,
        "taste_profile": [0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
        "genre_points": {},
        "liked_songs": [],
        "saved_songs": [],
        "interacted_songs": [],
        "skipped_songs": []
    }
    save_db(db)
    return {"status": "success", "username": username}

class EditUserReq(BaseModel):
    old_pin: str
    new_username: str
    new_logo: int
    new_pin: str

@app.put("/api/users/{old_username}")
def edit_user(old_username: str, req: EditUserReq):
    db = load_db()
    if old_username not in db:
        return {"error": "User not found"}
        
    user_data = db[old_username]
    if user_data.get("pin", "0000") != req.old_pin:
        return {"error": "Invalid current PIN"}
        
    new_username = req.new_username.strip()
    
    if new_username != old_username and new_username in db:
        return {"error": "New username is already taken"}
        
    user_data["pin"] = req.new_pin
    user_data["logo"] = req.new_logo
    
    if new_username != old_username:
        db[new_username] = user_data
        del db[old_username]
        
        blends = load_blends()
        changed_blends = False
        for b_id, b in blends.items():
            if old_username in b["users"]:
                idx = b["users"].index(old_username)
                b["users"][idx] = new_username
                if b["sender"] == old_username:
                    b["sender"] = new_username
                changed_blends = True
        
        if changed_blends:
            save_blends(blends)
            
    save_db(db)
    return {"status": "success", "username": new_username}

@app.delete("/api/users/{username}")
def delete_user(username: str, pin: str):
    db = load_db()
    if username in db:
        if db[username].get("pin", "0000") != pin:
            return {"error": "Invalid PIN"}
        del db[username]
        save_db(db)
        return {"status": "success"}
    return {"error": "User not found"}

class LoginReq(BaseModel):
    username: str
    pin: str

@app.post("/api/login")
def login_user(req: LoginReq):
    global active_user, user_state, genre_points
    db = load_db()
    username = req.username.strip()
    if username not in db:
        return {"error": "User not found"}
        
    user_data = db[username]
    if user_data.get("pin", "0000") != req.pin:
        return {"error": "Invalid PIN"}
        
    active_user = username
    
    # Mount state
    user_state = torch.tensor(user_data.get("taste_profile", [0.5]*6))
    genre_points = user_data.get("genre_points", {})
    
    # Expand full track objects for frontend
    liked = [get_track_by_id(tid) for tid in user_data.get("liked_songs", [])]
    saved = [get_track_by_id(tid) for tid in user_data.get("saved_songs", [])]
    liked = [t for t in liked if t is not None]
    saved = [t for t in saved if t is not None]
    
    return {
        "username": username,
        "logo": user_data.get("logo", 0),
        "taste_profile": user_state.tolist(),
        "liked_songs": liked,
        "saved_songs": saved,
        "interacted_songs": user_data.get("interacted_songs", []),
        "skipped_songs": user_data.get("skipped_songs", [])
    }

class CreateBlendReq(BaseModel):
    username: str
    target_username: str

@app.post("/api/blends")
def create_blend(req: CreateBlendReq):
    ur = load_db()
    if req.username not in ur or req.target_username not in ur:
        return {"error": "User not found"}
    blends = load_blends()
    
    for b_id, b in blends.items():
        if req.username in b["users"] and req.target_username in b["users"]:
            return {"error": "Blend already exists between these users"}

    blend_id = str(uuid.uuid4())
    blends[blend_id] = {
        "id": blend_id,
        "users": [req.username, req.target_username],
        "status": "pending",
        "sender": req.username,
        "playlist": []
    }
    save_blends(blends)
    return {"status": "success", "blend_id": blend_id}

@app.get("/api/blends/{username}")
def get_user_blends(username: str):
    blends = load_blends()
    users_db = load_db()
    
    my_blends = []
    for b_id, b in blends.items():
        if username in b["users"]:
            other_user = b["users"][0] if b["users"][1] == username else b["users"][1]
            b_enhanced = dict(b)
            b_enhanced["other_user"] = {
                 "username": other_user,
                 "logo": users_db.get(other_user, {}).get("logo", 0)
            }
            if b_enhanced["status"] == "accepted":
                playlist_details = []
                for p_item in b.get("playlist", []):
                    tid = p_item if isinstance(p_item, str) else p_item["track_id"]
                    t_info = get_track_by_id(tid)
                    if t_info:
                        t_dict = dict(t_info)
                        if isinstance(p_item, dict):
                            t_dict["blend_match"] = p_item["match"]
                        else:
                            t_dict["blend_match"] = "both"
                        playlist_details.append(t_dict)
                b_enhanced["playlist"] = playlist_details
            my_blends.append(b_enhanced)
    # Sort them nicely, accepted first maybe, or pending first
    # Pending sent to us first
    my_blends.sort(key=lambda x: (x["status"] == "accepted", x["sender"] == username))
    return my_blends

@app.put("/api/blends/{blend_id}/accept")
def accept_blend(blend_id: str):
    blends = load_blends()
    if blend_id not in blends:
         return {"error": "Blend not found"}
    b = blends[blend_id]
    if b["status"] == "accepted":
         return {"status": "already accepted"}
    
    b["status"] = "accepted"
    users_db = load_db()
    u1, u2 = b["users"]
    
    t1 = torch.tensor(users_db.get(u1, {}).get("taste_profile", [0.5]*6))
    t2 = torch.tensor(users_db.get(u2, {}).get("taste_profile", [0.5]*6))
    
    # Mathematical Midpoint Target
    midpoint = (t1 + t2) / 2.0
    
    seen = set()
    scored = []
    for song in DATASET:
        tid = song["track_id"]
        sig = f"{song.get('track_name','').lower()}_{song.get('artists','').lower()}"
        if sig in seen:
            continue
            
        feat = TRACK_FEATURES.get(tid)
        if feat is not None:
             dist_mid = torch.norm(midpoint - feat).item()
             dist_u1 = torch.norm(t1 - feat).item()
             dist_u2 = torch.norm(t2 - feat).item()
             
             if abs(dist_u1 - dist_u2) < 0.1:
                 match_user = 'both'
             elif dist_u1 < dist_u2:
                 match_user = u1
             else:
                 match_user = u2
                 
             scored.append((dist_mid, {"track_id": tid, "match": match_user}))
             seen.add(sig)
             
    scored.sort(key=lambda x: x[0])
    b["playlist"] = [x[1] for x in scored[:20]]
    
    save_blends(blends)
    return {"status": "success", "playlist": b["playlist"]}

@app.delete("/api/blends/{blend_id}")
def delete_blend(blend_id: str):
    blends = load_blends()
    if blend_id in blends:
        del blends[blend_id]
        save_blends(blends)
        return {"status": "success"}
    return {"error": "Blend not found"}

@app.get("/api/recommendation")
def get_recommendation(exclude_id: str = None):
    # 1. Grab a broad randomized pool to explore
    # Instead of looping entire dataset, let's explore randomly
    pool = random.sample(DATASET, min(1000, len(DATASET)))
    if exclude_id:
        pool = [x for x in pool if x["track_id"] != exclude_id]
    
    # 2. Sort the entire pool strictly by the global Genre Points System!
    # This guarantees that genres you've liked bubble up to the top, and skipped genres sink to the bottom.
    pool.sort(key=lambda x: get_genre_score(x["track_genre"]), reverse=True)
    
    # 3. Supply only the highest scoring candidate pool to the DQN agent for final selection
    current_candidates = pool[:NUM_CANDIDATES]
    
    # Pass the genuine user acoustic profile (State) to the DQN!
    action_idx = global_rl_agent.select_action(user_state)
    recommended_track = current_candidates[action_idx]
    
    app.state.last_state = user_state.clone()
    app.state.last_action_idx = action_idx
    app.state.current_candidates = current_candidates
    
    return {
        "track_id": recommended_track["track_id"], 
        "name": recommended_track["track_name"],
        "artist": recommended_track["artists"].replace(";", ", "),
        "genre": recommended_track["track_genre"],
        "taste_profile": user_state.tolist()
    }

@app.get("/api/surprise")
def get_surprise(exclude_id: str = None):
    pool = random.sample(DATASET, min(2000, len(DATASET)))
    if exclude_id:
        pool = [x for x in pool if x["track_id"] != exclude_id]
    recommended_track = random.choice(pool)
    
    app.state.last_state = user_state.clone()
    app.state.last_action_idx = 0
    app.state.current_candidates = [recommended_track]
    
    return {
        "track_id": recommended_track["track_id"], 
        "name": recommended_track["track_name"],
        "artist": recommended_track["artists"].replace(";", ", "),
        "genre": recommended_track["track_genre"],
        "taste_profile": user_state.tolist()
    }

class InteractionRequest(BaseModel):
    action: str
    track_id: str

@app.post("/api/interaction")
def log_interaction(req: InteractionRequest):
    global user_state
    reward = compute_offline_reward(req.action)
    
    # Register the reward explicitly into the global Genre Points System!
    for song in getattr(app.state, "current_candidates", []):
        if song["track_id"] == req.track_id:
            genre = song["track_genre"]
            if genre not in genre_points:
                genre_points[genre] = 0.0
            
            # Award points directly to the genre
            genre_points[genre] += reward
            break

    # Deep Q-Network Context Processing (The Core RL Upgrade)
    # Shift their mathematical Taste Profile dynamically so the UI radar updates visibly!
    if req.action in ["like", "save"]:
        track_tensor = TRACK_FEATURES.get(req.track_id, user_state)
        # Shift user state 30% towards the newly liked/saved song's acoustic features
        user_state = (user_state * 0.7) + (track_tensor * 0.3)
    elif req.action == "play":
        track_tensor = TRACK_FEATURES.get(req.track_id, user_state)
        # Shift user state 10% towards played song
        user_state = (user_state * 0.9) + (track_tensor * 0.1)
    elif req.action == "skip":
        track_tensor = TRACK_FEATURES.get(req.track_id, user_state)
        # Shift user state 20% AWAY from skipped song (towards the opposite features)
        opposite = 1.0 - track_tensor
        user_state = (user_state * 0.8) + (opposite * 0.2)
        
    user_state = torch.clamp(user_state, 0.0, 1.0)
    
    # Persistent Sync to active_user db
    if active_user:
        db = load_db()
        usr = db[active_user]
        usr["taste_profile"] = user_state.tolist()
        usr["genre_points"] = genre_points
        
        # update arrays
        if req.action == "like":
            if req.track_id not in usr["liked_songs"]:
                usr["liked_songs"].insert(0, req.track_id)
        elif req.action == "save":
            if req.track_id not in usr["saved_songs"]:
                usr["saved_songs"].insert(0, req.track_id)
        
        if req.action in ["like", "save", "play"]:
             if req.track_id not in usr["interacted_songs"]:
                 usr["interacted_songs"].insert(0, req.track_id)
             if req.track_id in usr["skipped_songs"]:
                 usr["skipped_songs"].remove(req.track_id)
        elif req.action == "skip":
             if req.track_id not in usr["skipped_songs"]:
                 usr["skipped_songs"].insert(0, req.track_id)
        
        save_db(db)

    next_state = user_state.clone()
    last_state = getattr(app.state, "last_state", user_state.clone())
    last_action_idx = getattr(app.state, "last_action_idx", 0)
    
    # PUSH the genuine transition memory to the PyTorch DQN buffer and backpropagate!
    global_rl_agent.memory.push(last_state, last_action_idx, reward, next_state, done=False)
    loss = global_rl_agent.update_model()
    
    return {"status": "success", "reward": reward, "loss": loss, "taste_profile": user_state.tolist()}

@app.get("/api/search")
def search_songs(query: str):
    query = query.lower()
    results = []
    # Exhaustively search both artist and track names
    for song in DATASET:
        if query in song["track_name"].lower() or query in song["artists"].lower():
            results.append({
                "track_id": song["track_id"],
                "name": song["track_name"],
                "artist": song["artists"].replace(";", ", "),
                "genre": song["track_genre"]
            })
            if len(results) >= 15:
                break
    return results
