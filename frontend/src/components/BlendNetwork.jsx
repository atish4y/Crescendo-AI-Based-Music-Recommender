import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { LOGOS } from './Logos';

export default function BlendNetwork({ activeUser, onPlayTrack, onGoBack }) {
  const [blends, setBlends] = useState([]);
  const [selectedBlend, setSelectedBlend] = useState(null);
  const [otherUsers, setOtherUsers] = useState([]);
  const [showInviteModal, setShowInviteModal] = useState(false);

  useEffect(() => {
    fetchBlends();
    fetchOtherUsers();
  }, []);

  const fetchBlends = async () => {
    try {
      const res = await axios.get(`http://localhost:8000/api/blends/${activeUser.username}`);
      setBlends(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchOtherUsers = async () => {
    try {
      const res = await axios.get('http://localhost:8000/api/users');
      setOtherUsers(res.data.filter(u => u.username !== activeUser.username));
    } catch (err) {
      console.error(err);
    }
  };

  const sendInvite = async (targetUsername) => {
    try {
      await axios.post('http://localhost:8000/api/blends', {
        username: activeUser.username,
        target_username: targetUsername
      });
      setShowInviteModal(false);
      fetchBlends();
    } catch (err) {
      alert("Failed to send invite or it already exists.");
    }
  };

  const acceptBlend = async (blendId) => {
    try {
      await axios.put(`http://localhost:8000/api/blends/${blendId}/accept`);
      fetchBlends();
    } catch (err) {
      console.error(err);
    }
  };

  const deleteBlend = async (blendId, e) => {
    e.stopPropagation();
    try {
      await axios.delete(`http://localhost:8000/api/blends/${blendId}`);
      if (selectedBlend && selectedBlend.id === blendId) {
          setSelectedBlend(null);
      }
      fetchBlends();
    } catch (err) {
      console.error(err);
    }
  };

  const pendingIncoming = blends.filter(b => b.status === 'pending' && b.sender !== activeUser.username);
  const pendingOutgoing = blends.filter(b => b.status === 'pending' && b.sender === activeUser.username);
  const acceptedBlends = blends.filter(b => b.status === 'accepted');

  if (selectedBlend) {
     return (
        <div className="w-full max-w-[1000px] bg-white/5 backdrop-blur-2xl rounded-3xl p-8 shadow-2xl border border-white/10 flex flex-col gap-6 animate-fade-in relative pb-32">
           <button onClick={() => setSelectedBlend(null)} className="absolute top-8 left-8 text-gray-400 hover:text-white transition-colors flex items-center gap-2 font-bold uppercase text-xs tracking-widest bg-white/5 px-4 py-2 rounded-full hover:bg-white/10 border border-white/10">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
              Back
           </button>
           
           <div className="flex flex-col items-center gap-4 mt-12 mb-4">
              <div className="flex items-center -space-x-6">
                 <div className="w-24 h-24 rounded-full border-4 border-black/40 bg-black/20 shrink-0 drop-shadow-xl z-20 flex items-center justify-center">
                    {LOGOS[activeUser.logo]}
                 </div>
                 <div className="w-24 h-24 rounded-full border-4 border-black/40 bg-black/20 shrink-0 drop-shadow-xl z-10 flex items-center justify-center">
                    {LOGOS[selectedBlend.other_user.logo]}
                 </div>
              </div>
              <h2 className="text-4xl font-extrabold text-white drop-shadow-lg tracking-tight">Blend with <span className="capitalize text-green-400">{selectedBlend.other_user.username}</span></h2>
              <p className="text-sm font-medium text-gray-400 uppercase tracking-widest bg-white/5 px-4 py-1.5 rounded-full border border-white/10">Mathematically Tuned Playlist</p>
           </div>
           
           <div className="w-full flex flex-col gap-3">
              {selectedBlend.playlist.map((track, idx) => (
                  <div key={idx} onClick={() => onPlayTrack(track, selectedBlend.other_user.username)} className="bg-white/5 backdrop-blur-md p-4 rounded-2xl flex justify-between items-center hover:bg-white/10 transition-all duration-300 border border-white/5 border-l-4 border-l-transparent hover:border-l-green-400 cursor-pointer group shadow-lg">
                      <div className="flex items-center gap-4">
                          <div className="text-gray-500 font-bold w-6 text-right group-hover:text-green-400">{idx + 1}</div>
                          
                          <div className="w-8 h-8 rounded-full bg-black/30 border border-white/5 flex items-center justify-center shrink-0 shadow-inner" title={track.blend_match === 'both' ? 'Matches both tastes equally' : `Matches ${track.blend_match}'s taste`}>
                              {track.blend_match === 'both' ? (
                                  <span className="text-sm drop-shadow-md">🤝</span>
                              ) : (
                                  track.blend_match === activeUser.username ? (
                                      <div className="w-5 h-5 flex items-center justify-center" aria-hidden="true">{LOGOS[activeUser.logo]}</div>
                                  ) : (
                                      <div className="w-5 h-5 flex items-center justify-center" aria-hidden="true">{LOGOS[selectedBlend.other_user.logo]}</div>
                                  )
                              )}
                          </div>

                          <div>
                            <p className="font-bold text-lg text-white group-hover:text-green-300 transition-colors drop-shadow-sm leading-tight">{track.name}</p>
                            <p className="text-sm text-gray-400 mt-0.5 tracking-wide">{track.artist.replace(/[["\]']/g, '')}</p>
                          </div>
                      </div>
                      <div className="flex items-center gap-4">
                          <span className="text-[10px] text-gray-300 uppercase tracking-widest bg-white/10 px-3 py-1.5 rounded border border-white/10">{track.genre}</span>
                          <button className="text-white/40 hover:text-white transition-colors bg-white/5 hover:bg-green-500/80 p-3 rounded-full border border-white/10 shadow-inner group-hover:bg-green-500 group-hover:text-white group-hover:border-green-400/50">
                             <svg className="w-5 h-5 ml-0.5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" /></svg>
                          </button>
                      </div>
                  </div>
              ))}
           </div>
        </div>
     );
  }

  return (
    <div className="w-full max-w-[1000px] flex flex-col items-center gap-10 animate-fade-in z-10">
      
      {/* Blend Header */}
      <div className="flex items-center justify-between w-full bg-white/5 backdrop-blur-2xl px-10 py-8 rounded-[2.5rem] shadow-2xl border border-white/10">
          <div>
              <h1 className="text-4xl md:text-5xl font-extrabold text-white drop-shadow-lg tracking-tight mb-2">Your Blends</h1>
              <p className="text-gray-400 font-medium">Merge musical DNA with anyone in the system.</p>
          </div>
          <button onClick={() => setShowInviteModal(true)} className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-400 hover:to-emerald-500 text-white font-bold px-6 py-4 rounded-2xl shadow-xl transform hover:scale-105 active:scale-95 transition-all duration-300 uppercase tracking-wider text-sm border border-white/20 flex items-center gap-2">
             <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
             Create a Blend
          </button>
      </div>

      <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Active Blends */}
          <div className="bg-white/5 backdrop-blur-2xl rounded-[2rem] p-8 shadow-2xl border border-white/10 flex flex-col flex-1 transform transition-all hover:bg-white/10 group">
              <h2 className="text-xl font-bold text-white mb-6 uppercase tracking-widest flex items-center gap-3 border-b border-white/10 pb-4">
                 <svg className="w-6 h-6 text-green-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
                 Active Blends
              </h2>
              <div className="flex flex-col gap-4">
                  {acceptedBlends.length === 0 ? (
                      <div className="text-gray-400 italic text-center py-8">No active blends yet. Start one!</div>
                  ) : (
                      acceptedBlends.map(b => (
                          <div key={b.id} onClick={() => setSelectedBlend(b)} className="bg-white/10 p-4 rounded-2xl flex justify-between items-center cursor-pointer hover:bg-white/20 hover:scale-[1.02] transition-all border border-white/10 shadow-lg">
                              <div className="flex items-center -space-x-3">
                                 <div className="w-12 h-12 rounded-full border-2 border-black/40 bg-black/20 shrink-0 z-20 flex items-center justify-center">{LOGOS[activeUser.logo]}</div>
                                 <div className="w-12 h-12 rounded-full border-2 border-black/40 bg-black/20 shrink-0 z-10 flex items-center justify-center">{LOGOS[b.other_user.logo]}</div>
                              </div>
                              <div className="font-bold text-white text-lg capitalize tracking-wide">{b.other_user.username}</div>
                              <div className="flex items-center gap-3">
                                 <div className="text-xs font-bold uppercase tracking-widest text-green-300 bg-green-900/40 px-3 py-1.5 rounded border border-green-500/30">Ready</div>
                                 <button onClick={(e) => deleteBlend(b.id, e)} className="text-gray-400 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all p-1.5 bg-black/20 hover:bg-red-500/20 rounded-full border border-transparent hover:border-red-500/30" title="Delete Blend">
                                     <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                 </button>
                              </div>
                          </div>
                      ))
                  )}
              </div>
          </div>

          {/* Invites Box */}
          <div className="bg-white/5 backdrop-blur-2xl rounded-[2rem] p-8 shadow-2xl border border-white/10 flex flex-col flex-1 transform transition-all hover:bg-white/10 group">
              <h2 className="text-xl font-bold text-white mb-6 uppercase tracking-widest flex items-center gap-3 border-b border-white/10 pb-4">
                 <svg className="w-6 h-6 text-blue-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 19v-8.93a2 2 0 01.89-1.664l7-4.666a2 2 0 012.22 0l7 4.666A2 2 0 0121 10.07V19M3 19a2 2 0 002 2h14a2 2 0 002-2M3 19l6.75-4.5M21 19l-6.75-4.5M3 10l6.75 4.5M21 10l-6.75 4.5m0 0l-1.14.76a2 2 0 01-2.22 0l-1.14-.76" /></svg>
                 Inbox
              </h2>
              <div className="flex flex-col gap-4">
                  {pendingIncoming.length === 0 && pendingOutgoing.length === 0 && (
                      <div className="text-gray-400 italic text-center py-8">Inbox clean. No pending requests.</div>
                  )}
                  {pendingIncoming.map(b => (
                       <div key={b.id} className="bg-blue-500/10 p-4 rounded-2xl flex justify-between items-center border border-blue-500/20 shadow-lg">
                          <div className="flex items-center gap-3">
                              <div className="w-10 h-10 flex items-center justify-center shrink-0">{LOGOS[b.other_user.logo]}</div>
                              <div className="font-bold text-white capitalize">{b.other_user.username}</div>
                          </div>
                          <div className="flex items-center gap-2">
                             <button onClick={() => acceptBlend(b.id)} className="bg-blue-500 hover:bg-blue-400 text-white text-xs font-bold uppercase tracking-widest px-4 py-2 rounded-xl border border-blue-400 shadow-lg transform hover:scale-105 transition-all">
                                 Accept
                             </button>
                             <button onClick={(e) => deleteBlend(b.id, e)} className="text-blue-400 hover:text-red-400 transition-all p-2 bg-blue-500/10 hover:bg-red-500/20 rounded-xl" title="Delete Invite">
                                 <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                             </button>
                          </div>
                      </div>
                  ))}
                  {pendingOutgoing.map(b => (
                       <div key={b.id} className="bg-white/5 p-4 rounded-2xl flex justify-between items-center border border-white/10 shadow-lg opacity-60">
                          <div className="flex items-center gap-3">
                              <div className="w-10 h-10 flex items-center justify-center shrink-0">{LOGOS[b.other_user.logo]}</div>
                              <div className="font-bold text-gray-300 capitalize">{b.other_user.username}</div>
                          </div>
                          <div className="flex items-center gap-2">
                             <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Sent</div>
                             <button onClick={(e) => deleteBlend(b.id, e)} className="text-gray-400 hover:text-red-400 transition-all p-1.5 bg-black/20 hover:bg-red-500/20 rounded-full" title="Delete Invite">
                                 <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                             </button>
                          </div>
                      </div>
                  ))}
              </div>
          </div>
      </div>

      {showInviteModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-xl z-[100] flex items-center justify-center p-4">
             <div className="bg-[#181818] border border-white/10 rounded-3xl p-8 w-full max-w-md shadow-2xl flex flex-col items-center">
                 <h2 className="text-2xl font-bold text-white mb-6 uppercase tracking-widest text-center">Send Blend Request</h2>
                 <div className="w-full flex flex-col gap-3 max-h-[400px] overflow-y-auto mb-6 no-scrollbar">
                     {otherUsers.map(u => {
                         const existing = blends.find(b => b.users.includes(u.username));
                         return (
                             <div key={u.username} onClick={() => !existing && sendInvite(u.username)} className={`flex items-center justify-between p-4 rounded-2xl border ${existing ? 'border-white/5 bg-white/5 opacity-50 cursor-not-allowed' : 'border-white/10 bg-white/10 hover:bg-white/20 cursor-pointer hover:scale-[1.03] shadow-lg hover:shadow-xl'} transition-all duration-300 ease-in-out`}>
                                 <div className="flex items-center gap-4">
                                     <div className="w-10 h-10 flex items-center justify-center">{LOGOS[u.logo]}</div>
                                     <span className="font-bold text-white text-lg capitalize tracking-wide">{u.username}</span>
                                 </div>
                                 {existing ? <span className="text-[10px] font-extrabold uppercase tracking-widest text-green-400 px-2 py-1 bg-green-500/20 rounded border border-green-500/30">{existing.status}</span> : <span className="text-xs font-bold uppercase tracking-widest text-blue-400">Invite</span>}
                             </div>
                         )
                     })}
                 </div>
                 <button onClick={() => setShowInviteModal(false)} className="w-full py-3 bg-red-500/10 hover:bg-red-500/20 text-red-500 font-bold uppercase tracking-widest rounded-xl border border-red-500/20 transition-all">Cancel</button>
             </div>
          </div>
      )}
    </div>
  );
}
