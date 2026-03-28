# Crescendo - RL Music Recommender

Crescendo is a fully standalone, full-stack music recommendation system powered by Reinforcement Learning. It ditches the restrictions of external APIs (like Spotify's recommendation endpoints) and relies entirely on local datasets and a custom Deep Q-Network (DQN) to generate personalized music blends.

---

## ✨ Core Application Features

### 👥 Secure Multi-User System
- **Profile Switching:** Seamlessly switch between different listener profiles.
- **PIN Protection:** Each profile is secured by an encrypted PIN, ensuring individualized taste profiles and recommendation integrity.

### 🔀 The Blend Network
- **Social Integration:** Send and accept "Blend Requests" with other registered users. 
- **Taste Merging:** When you blend with a friend, Crescendo mathematically merges both RL taste profiles to recommend songs that satisfy both listeners simultaneously. 

### 🎶 Save & Skip Interaction Engine
- Discovering music revolves around intuitive **Save** and **Skip** actions on the built-in Spotify player.
- Every action you take directly impacts your taste profile and feeds immediately into the Reinforcement Learning model.

### 📊 Live Vibe & Mood Radar
- **Visualized Taste:** A beautiful, real-time Radar Chart (built with Recharts) that instantly visually morphs according to your mood.
- It maps continuous audio features (like *Acousticness, Danceability, Energy, Liveness, and Valence*) so you can visually see how your tastes are evolving.

### 🎨 Dynamic Ambient Customization
- **Intelligent Theming:** The application utilizes a premium "glassmorphic" user interface.
- As new tracks play, the background ambient glow automatically extracts and matches the primary color palette of the current track's album artwork, wrapping your session in a customized mood.

---

## 🧠 Reinforcement Learning (RL) Concept Used

**Deep Q-Network (DQN)**  
The core AI of Crescendo operates on a Deep Q-Network (DQN) architecture built with PyTorch. Here is exactly how the user experience is mapped to the RL domain:

1. **Agent:** Our PyTorch neural network that maps user states to the highest-predicted Q-value actions (song recommendations).
2. **Environment:** The vast music catalog (offline Kaggle dataset: `f_dataset.csv` / `final_clean_dataset.csv`) consisting of various multi-dimensional audio features.
3. **State:** The current user profile, represented as a continuous tensor combining their historical genre preferences and dynamic mood features.
4. **Action:** Selecting and outputting a specific song track for the user to listen to.
5. **Reward System:**  
   - **`+1.0` Reward:** User hit **"Save/Like"** (Reinforces the agent to exploit similar acoustic vectors).
   - **`-1.0` Penalty:** User hit **"Skip"** (Penalizes the state-action pair, forcing the agent to adapt away from that vector).
6. **Exploration vs. Exploitation:** The system uses an **Epsilon-Greedy policy** (`eps_decay`). When epsilon is high, the AI deliberately "explores" wild, unknown genres randomly to gauge your reaction. Over time, epsilon decays, and the AI "exploits" to heavily recommend your proven favorite styles.
7. **Replay Memory:** Your listening sessions `(state, action, reward, next_state)` are stored in an experience buffer (`ReplayMemory`). The backend samples mini-batches from this buffer to stably train the Q-network continuously via gradient descent (MSE Loss), ensuring it learns deeply without forgetting past tastes.

---

## 🛠️ Tech Stack & Dependencies

### Frontend
A futuristic, premium "glassmorphic" web UI designed for seamless user experience.
- **Framework:** React 19 + Vite (`@vitejs/plugin-react`)
- **Styling:** Tailwind CSS v4 + Autoprefixer
- **Icons:** `lucide-react`
- **Data Visualization:** `recharts` (for live taste-profile graphs)
- **HTTP Client:** `axios`
- **Spotify Web SDK Playback:** For rendering custom iframe players.

### Backend
A high-performance asynchronous API serving the machine learning model.
- **Framework:** FastAPI
- **Server:** Uvicorn
- **Machine Learning:** PyTorch (`torch`)
- **Database ORM:** SQLModel (`sqlmodel`) + SQLite (`music_rec.db`)
- **Other utilities:** `python-dotenv`, `httpx`, `pytest`

---

## 🚀 Full Setup & Installation Guide

To run the application locally, you will need to open **two separate terminals**—one for the backend and one for the frontend.

### Prerequisites
- **Python 3.9+** installed on your system.
- **Node.js 18+** installed on your system.

### Part 1: Backend (Machine Learning & API)

1. Open your terminal and navigate to the `backend` folder:
   ```bash
   cd path/to/Crescendo/backend
   ```

2. **Create a Virtual Environment (venv):**
   It is highly recommended to isolate backend dependencies.
   ```bash
   python -m venv venv
   ```

3. **Activate the Virtual Environment:**
   - On **Windows**:
     ```bash
     .\venv\Scripts\activate
     ```
   - On **macOS/Linux**:
     ```bash
     source venv/bin/activate
     ```

4. **Install Python Dependencies:**
   With the virtual environment activated, install the required packages:
   ```bash
   pip install fastapi uvicorn torch sqlmodel python-dotenv httpx pytest
   ```

5. **Ensure Dataset is Present:**
   Verify that your Kaggle dataset (`f_dataset.csv`) is securely placed inside the `backend` folder. The AI relies on this dataset to extract acoustic features.

6. **Start the FastAPI Server:**
   ```bash
   uvicorn main:app --reload
   ```
   The backend should now be running at `http://127.0.0.1:8000`.

### Part 2: Frontend (Web Interface)

1. Open a **new terminal window** and navigate to the `frontend` folder:
   ```bash
   cd path/to/Crescendo/frontend
   ```

2. **Install Node.js Dependencies:**
   Install all the packages specified in `package.json`:
   ```bash
   npm install
   ```

3. **Start the Vite Development Server:**
   ```bash
   npm run dev
   ```

4. **View the Application:**
   Open your browser and navigate to the provided Vite URL:
   ```text
   http://localhost:5173
   ```

---
**Enjoy exploring your dynamically personalized AI music journey!**
