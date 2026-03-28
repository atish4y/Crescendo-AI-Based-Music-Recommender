# Crescendo - RL Music Recommender

Crescendo is a fully standalone, full-stack music recommendation system powered by Reinforcement Learning. It ditches the restrictions of external APIs (like Spotify's recommendation endpoints) and relies entirely on local datasets and a custom Deep Q-Network (DQN) to generate personalized music blends.

## 🧠 Reinforcement Learning (RL) Concept Used

**Deep Q-Network (DQN)**
The core AI of Crescendo operates on a Deep Q-Network (DQN) architecture built with PyTorch. Here is how the problem is mapped to the RL domain:

1. **Agent:** Our recommender model mapping user states to song recommendations.
2. **Environment:** The music catalog (offline Kaggle dataset: `f_dataset.csv` / `final_clean_dataset.csv`) consisting of various audio features (acousticness, danceability, energy, etc.).
3. **State:** The current user profile represented as a continuous vector based on their listening history and genre preferences.
4. **Action:** Recommending a specific song to the user.
5. **Reward Function:** Positive rewards for "Liked/Saved" actions and negative rewards for "Skipped" actions.
6. **Exploration vs. Exploitation:** The system uses an **Epsilon-Greedy policy** (`eps_decay`) to balance suggesting safe, known favorites vs. exploring new genres.
7. **Replay Memory:** Experiences `(state, action, reward, next_state)` are stored in a buffer (`ReplayMemory`) and sampled in mini-batches to stably train the Q-network via gradient descent (MSE Loss).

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
