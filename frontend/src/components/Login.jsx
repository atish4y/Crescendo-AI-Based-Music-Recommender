import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { LOGOS } from './Logos';

export default function Login({ onLoginComplete }) {
  const [users, setUsers] = useState([]);
  const [newUsername, setNewUsername] = useState("");
  const [newPin, setNewPin] = useState("");
  const [selectedLogo, setSelectedLogo] = useState(0);
  const [error, setError] = useState("");
  const [deletingUser, setDeletingUser] = useState(null);
  
  const [loginUser, setLoginUser] = useState(null);
  const [loginPin, setLoginPin] = useState("");
  
  const [editingUser, setEditingUser] = useState(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const res = await axios.get('http://localhost:8000/api/users');
      setUsers(res.data);
    } catch (err) {
      console.error("Failed to fetch users", err);
    }
  };

  const confirmDeleteUser = async (username, pin) => {
    try {
      const res = await axios.delete(`http://localhost:8000/api/users/${username}?pin=${pin}`);
      if (res.data.error) {
          setError(res.data.error);
          return;
      }
      setUsers(users.filter(u => u.username !== username));
      setDeletingUser(null);
      setError("");
    } catch (err) {
      setError("Failed to delete user.");
      setDeletingUser(null);
    }
  };

  const handleLoginSubmit = async (e, forcePin = null) => {
    if (e) e.preventDefault();
    const pinToUse = forcePin || loginPin;
    if (pinToUse.length !== 4) return;
    
    try {
      const res = await axios.post('http://localhost:8000/api/login', { username: loginUser, pin: pinToUse });
      if (res.data.error) {
         setError(res.data.error);
         return;
      }
      onLoginComplete(res.data);
    } catch (err) {
      setError("Login failed.");
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingUser.newUsername.trim()) return;
    try {
      const res = await axios.put(`http://localhost:8000/api/users/${editingUser.username}`, {
          old_pin: editingUser.oldPin,
          new_username: editingUser.newUsername.trim(),
          new_logo: editingUser.logo,
          new_pin: editingUser.newPin
      });
      if (res.data.error) {
          setError(res.data.error);
          return;
      }
      setEditingUser(null);
      setError("");
      fetchUsers();
    } catch (err) {
      setError("Failed to update profile.");
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!newUsername.trim() || !newPin) return;
    try {
      const res = await axios.post('http://localhost:8000/api/users', { 
         username: newUsername.trim(), 
         logo: selectedLogo,
         pin: newPin
      });
      if (res.data.error) {
         setError(res.data.error);
         return;
      }
      const loginRes = await axios.post('http://localhost:8000/api/login', { username: newUsername.trim(), pin: newPin });
      onLoginComplete(loginRes.data);
    } catch (err) {
      setError("Failed to create user.");
    }
  };

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center py-10 px-4 font-sans text-gray-200 relative overflow-hidden z-0 w-full">
      {editingUser && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-xl px-4 animate-fade-in">
              <div className="w-full max-w-3xl bg-white/5 backdrop-blur-3xl border border-white/10 rounded-[2rem] p-8 shadow-[0_0_50px_rgba(0,0,0,0.5)] relative flex flex-col md:flex-row gap-8 items-center">
                  <button onClick={() => { setEditingUser(null); setError(""); }} className="absolute top-6 right-6 text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 p-2 rounded-full transition-all border border-white/5 hover:border-white/20 shadow-sm">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                  
                  {/* Left Side: Avatar and Info */}
                  <div className="flex-1 flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-white/10 pb-6 md:pb-0 md:pr-8 w-full md:w-auto">
                      <div className="w-32 h-32 mb-6 rounded-full border-[3px] border-white/10 bg-black/40 flex items-center justify-center drop-shadow-2xl">
                          {LOGOS[editingUser.logo]}
                      </div>
                      <h2 className="text-3xl font-extrabold text-white capitalize drop-shadow-md text-center">{editingUser.username}</h2>
                      <p className="text-gray-400 mt-2 text-sm text-center">Update your credentials.</p>
                  </div>
                  
                  {/* Right Side: Edit Form */}
                  <form onSubmit={handleEditSubmit} className="flex-1 flex flex-col gap-4 justify-center w-full">
                      <div>
                          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pl-2 block mb-1">Old PIN (Required)</label>
                          <input type="password" maxLength="4" pattern="\d{4}" value={editingUser.oldPin} onChange={(e) => setEditingUser({...editingUser, oldPin: e.target.value})} required className="w-full bg-white/5 border border-white/10 text-white px-4 py-3 rounded-xl outline-none focus:border-blue-400 transition-all text-center tracking-[0.5em] font-mono text-xl" placeholder="••••" />
                      </div>
                      <div className="flex gap-4">
                          <div className="flex-1">
                              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pl-2 block mb-1">New Username</label>
                              <input type="text" value={editingUser.newUsername} onChange={(e) => setEditingUser({...editingUser, newUsername: e.target.value})} maxLength="15" required className="w-full bg-white/5 border border-white/10 text-white px-4 py-3 rounded-xl outline-none focus:border-blue-400 transition-all font-bold text-center" />
                          </div>
                          <div className="w-[120px]">
                              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pl-2 block mb-1">New PIN</label>
                              <input type="password" maxLength="4" pattern="\d{4}" value={editingUser.newPin} onChange={(e) => setEditingUser({...editingUser, newPin: e.target.value})} required className="w-full bg-white/5 border border-white/10 text-white px-4 py-3 rounded-xl outline-none focus:border-blue-400 transition-all text-center tracking-[0.5em] font-mono text-xl" placeholder="••••" />
                          </div>
                      </div>
                      <div>
                          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pl-2 block mb-1">New Avatar</label>
                          <div className="grid grid-cols-5 gap-2 p-3 bg-white/5 rounded-2xl border border-white/10">
                              {LOGOS.map((logo, idx) => (
                                  <div key={idx} onClick={() => setEditingUser({...editingUser, logo: idx})} className={`aspect-square p-2 cursor-pointer rounded-xl transition-all hover:scale-110 flex items-center justify-center ${editingUser.logo === idx ? 'bg-white/20 border border-white/40 shadow-lg scale-110' : 'hover:bg-white/10'}`}>{logo}</div>
                              ))}
                          </div>
                      </div>
                      {error && <div className="text-red-400 text-sm font-bold text-center">{error}</div>}
                      <button type="submit" className="w-full mt-2 bg-white/5 hover:bg-white/10 backdrop-blur-md text-white font-bold py-3.5 rounded-xl shadow-lg transform hover:-translate-y-0.5 transition-all duration-300 uppercase tracking-widest border border-white/20 hover:border-white/40">Save Changes</button>
                  </form>
              </div>
          </div>
      )}

      {loginUser && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/95 backdrop-blur-2xl animate-fade-in">
              <form onSubmit={handleLoginSubmit} className="flex flex-col items-center gap-8 p-10 relative">
                   <button type="button" onClick={() => { setLoginUser(null); setLoginPin(""); setError(""); }} className="absolute -top-16 right-0 text-gray-500 hover:text-white transition-colors bg-white/5 hover:bg-white/10 p-3 rounded-full">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                   </button>
                   <div className="w-24 h-24 rounded-full border-4 border-white/10 bg-white/5 flex items-center justify-center mb-2 drop-shadow-2xl">
                       {LOGOS[users.find(u => u.username === loginUser)?.logo || 0]}
                   </div>
                   <div className="text-center">
                       <h2 className="text-4xl font-extrabold text-white tracking-widest mb-2">Enter PIN</h2>
                       <p className="text-gray-400 text-sm font-medium uppercase tracking-widest">Listening as <span className="text-white ml-1">{loginUser}</span></p>
                   </div>
                   
                   <input 
                      type="password" 
                      value={loginPin} 
                      onChange={(e) => {
                          const val = e.target.value;
                          if (val.length <= 4) setLoginPin(val);
                          if (val.length === 4) {
                              handleLoginSubmit(null, val);
                          }
                      }} 
                      maxLength="4" 
                      pattern="\d{4}"
                      className="bg-transparent border-b-[3px] border-white/20 hover:border-white/50 text-center text-7xl font-mono tracking-[0.3em] text-white w-[300px] outline-none focus:border-white transition-colors pb-4 placeholder:text-gray-600 placeholder:opacity-50"
                      placeholder="••••"
                      autoFocus
                   />
                   {error && <div className="text-red-400 text-sm font-bold bg-red-500/10 px-4 py-2 rounded-lg border border-red-500/20">{error}</div>}
                   <button type="submit" className="mt-4 bg-white/5 backdrop-blur-md text-white border border-white/20 hover:border-white/60 hover:bg-white/10 font-extrabold py-4 px-14 rounded-full shadow-[0_0_30px_rgba(255,255,255,0.05)] hover:shadow-[0_0_40px_rgba(255,255,255,0.1)] hover:scale-105 transition-all uppercase tracking-widest text-lg">Enter</button>
              </form>
          </div>
      )}

      {deletingUser && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-[#181818] border border-white/10 p-6 rounded-3xl shadow-[0_0_50px_rgba(0,0,0,0.8)] flex flex-col items-center max-w-sm w-full mx-4 transform transition-all">
            <div className="w-14 h-14 rounded-full bg-red-500/10 text-red-500 flex items-center justify-center mb-5 border border-red-500/20">
              <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
            </div>
            <h3 className="text-xl font-extrabold text-white mb-2">Delete Profile?</h3>
            <p className="text-gray-400 text-center mb-4 text-sm leading-relaxed px-2">Are you sure you want to permanently delete <strong className="text-white">{deletingUser.username}</strong>? Their taste profile and RL history will be lost forever.</p>
            <div className="w-full mb-6 mt-1 px-4">
                 <input type="password" value={deletingUser.pin} onChange={(e) => setDeletingUser({...deletingUser, pin: e.target.value})} placeholder="••••" maxLength="4" pattern="\d{4}" className="w-full bg-white/5 border border-white/10 text-white px-4 py-3 rounded-xl outline-none focus:border-red-400 transition-all text-center tracking-[0.5em] font-mono text-xl" />
                 {error && <div className="text-red-400 text-sm font-bold text-center mt-3 bg-red-500/10 py-1.5 rounded-lg border border-red-500/20">{error}</div>}
            </div>
            <div className="flex gap-4 w-full">
              <button onClick={() => { setDeletingUser(null); setError(""); }} className="flex-1 py-3.5 rounded-2xl bg-white/5 hover:bg-white/10 text-white font-bold transition-all border border-white/10 hover:border-white/20">Cancel</button>
              <button onClick={() => confirmDeleteUser(deletingUser.username, deletingUser.pin)} className="flex-1 py-3.5 rounded-2xl bg-red-500 hover:bg-red-600 text-white font-bold transition-all shadow-lg border border-red-500/50 hover:shadow-red-500/20">Delete</button>
            </div>
          </div>
        </div>
      )}
      {/* Ambient background orbs */}
      <div className="absolute top-[20%] left-[10%] w-[500px] h-[500px] rounded-full blur-[150px] mix-blend-screen pointer-events-none -z-10 bg-white/10 animate-blob"></div>
      <div className="absolute bottom-[20%] right-[10%] w-[500px] h-[500px] rounded-full blur-[150px] mix-blend-screen pointer-events-none -z-10 bg-gray-400/10 animate-blob animation-delay-2000"></div>

      <div className="z-10 flex flex-col items-center mb-10">
          <h1 className="text-5xl md:text-6xl font-extrabold text-white drop-shadow-lg tracking-tight text-center pb-1 mt-4">
            Crescend<svg className="inline-block w-[0.75em] h-[0.75em] animate-[spin_4s_linear_infinite] drop-shadow-lg ml-[2px] mb-[0.1em]" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 14.5c-2.49 0-4.5-2.01-4.5-4.5S9.51 7.5 12 7.5s4.5 2.01 4.5 4.5-2.01 4.5-4.5 4.5zm0-5.5c-.55 0-1 .45-1 1s.45 1 1 1 1-.45 1-1-.45-1-1-1z"/></svg>
          </h1>
          <p className="text-sm md:text-base text-gray-400 font-bold tracking-[0.2em] uppercase text-center mt-2">
            A RL-Based Music Recommendation System
          </p>
      </div>

      <div className="w-full max-w-3xl bg-white/5 backdrop-blur-2xl rounded-3xl p-8 shadow-2xl border border-white/10 flex flex-col md:flex-row gap-8 items-stretch z-10 transition-all">
        
        {/* Left Side: Existing Users */}
        <div className="flex-1 border-r border-white/10 pr-8 flex flex-col items-center">
            <h2 className="text-3xl font-extrabold text-white mb-6 drop-shadow-md">Welcome Back</h2>
            <div className="w-full flex-1 overflow-y-auto max-h-[500px] custom-scrollbar space-y-4 pr-2">
                {users.length === 0 ? (
                    <p className="text-gray-400 italic text-center mt-10">No users found. Create one to start!</p>
                ) : (
                    users.map((u, i) => (
                        <div 
                            key={i} 
                            onClick={() => { setLoginUser(u.username); setLoginPin(""); }}
                            className="bg-white/5 border border-white/10 rounded-2xl p-4 flex items-center gap-4 cursor-pointer hover:bg-white/10 hover:scale-[1.03] transition-all duration-300 shadow-lg group relative"
                        >
                            <div className="w-16 h-16 shrink-0 group-hover:scale-110 transition-transform duration-300">
                                {LOGOS[u.logo]}
                            </div>
                            <div className="text-xl font-bold text-white capitalize drop-shadow-sm tracking-wide">
                                {u.username}
                            </div>
                            
                            {/* Actions Group */}
                            <div className="absolute right-4 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button 
                                    onClick={(e) => { e.stopPropagation(); setError(""); setEditingUser({username: u.username, logo: u.logo, oldPin: "", newUsername: u.username, newPin: ""}); }} 
                                    className="p-2.5 text-gray-400 hover:text-white bg-black/20 hover:bg-blue-500 rounded-full transition-all duration-200 border border-white/5 hover:border-blue-400 shadow-sm"
                                    title="Edit Profile"
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                                </button>
                                <button 
                                    onClick={(e) => { e.stopPropagation(); setError(""); setDeletingUser({username: u.username, pin: ""}); }} 
                                    className="p-2.5 text-gray-400 hover:text-white bg-black/20 hover:bg-red-500 rounded-full transition-all duration-200 border border-white/5 hover:border-red-400 shadow-sm"
                                    title="Delete Profile"
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>

        {/* Right Side: Create User */}
        <div className="flex-1 pl-4 flex flex-col justify-center">
            <h2 className="text-3xl font-extrabold text-white mb-2 drop-shadow-md text-center">New Profile</h2>
            <p className="text-gray-400 text-sm text-center mb-6">Train your own personal AI taste profile.</p>

            <form onSubmit={handleCreateUser} className="flex flex-col gap-6">
                <div className="flex gap-4">
                    <div className="flex-1">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-widest pl-2 block mb-2">Username</label>
                        <input 
                            type="text" 
                            value={newUsername}
                            onChange={(e) => setNewUsername(e.target.value)}
                            placeholder="e.g. atishay"
                            maxLength="15"
                            required
                            className="w-full bg-white/10 backdrop-blur-md border border-white/20 text-white px-5 py-3 rounded-xl shadow-inner outline-none focus:border-blue-400 focus:bg-white/15 transition-all font-bold"
                        />
                    </div>
                    <div className="w-[120px]">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-widest pl-2 block mb-2">Pin</label>
                        <input 
                            type="password" 
                            value={newPin}
                            onChange={(e) => setNewPin(e.target.value)}
                            placeholder="••••"
                            maxLength="4"
                            pattern="\d{4}"
                            required
                            className="w-full bg-white/10 backdrop-blur-md border border-white/20 text-white px-5 py-3 rounded-xl shadow-inner outline-none focus:border-blue-400 focus:bg-white/15 transition-all text-center tracking-[0.3em] font-mono text-xl"
                        />
                    </div>
                </div>

                <div>
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest pl-2 block mb-2">Select Avatar</label>
                    <div className="grid grid-cols-5 gap-3 p-2 bg-white/5 rounded-2xl border border-white/10">
                        {LOGOS.map((logo, idx) => (
                            <div 
                                key={idx}
                                onClick={() => setSelectedLogo(idx)}
                                className={`aspect-square p-2 cursor-pointer rounded-xl transition-all duration-300 transform hover:scale-110 flex items-center justify-center ${selectedLogo === idx ? 'bg-white/20 border border-white/40 shadow-xl scale-110' : 'bg-transparent border border-transparent hover:bg-white/10'}`}
                            >
                                <div className="w-full h-full">{logo}</div>
                            </div>
                        ))}
                    </div>
                </div>

                {error && <div className="text-red-400 text-sm text-center bg-red-500/10 py-2 rounded-lg border border-red-500/20">{error}</div>}

                <button 
                    type="submit"
                    className="w-full mt-2 bg-white/10 backdrop-blur-md hover:bg-white/20 text-white font-bold py-4 rounded-xl shadow-lg transform hover:-translate-y-1 transition-all duration-300 tracking-wide uppercase text-sm border border-white/20 hover:border-white/80"
                >
                    Start Listening
                </button>
            </form>
        </div>

      </div>
    </div>
  );
}
