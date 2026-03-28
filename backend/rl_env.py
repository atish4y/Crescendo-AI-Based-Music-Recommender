import torch

def encode_state(user_features: list, song_features: list) -> torch.Tensor:
    """
    Combines user's average historical features with the current context.
    For simplicity:
    user_features: [avg_tempo_norm, avg_energy, avg_valence]
    song_features: [tempo_norm, energy, valence]
    """
    state = user_features + song_features
    return torch.tensor(state, dtype=torch.float32)

def compute_reward(interaction_type: str, duration_sec: int) -> float:
    """
    Computes reward based on interaction.
    """
    if interaction_type == "skip":
        if duration_sec < 10:
            return -1.0
        return -0.2
    elif interaction_type == "add_to_playlist":
        return 3.0
    elif interaction_type == "like":
        return 2.0
    elif interaction_type == "play":
        if duration_sec > 120:
            return 1.0
        elif duration_sec > 30:
            return 0.5
        return 0.1
    return 0.0
