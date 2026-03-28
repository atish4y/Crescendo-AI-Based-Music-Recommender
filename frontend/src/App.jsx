import { useEffect, useState } from 'react';
import SpotifyPlayer from './components/SpotifyPlayer';
import axios from 'axios';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from 'recharts';
import Login from './components/Login';
import { LOGOS } from './components/Logos';
import BlendNetwork from './components/BlendNetwork';

function App() {
  const [currentTrack, setCurrentTrack] = useState(null);
  const [trackHistory, setTrackHistory] = useState([]);
  const [nextRecommendation, setNextRecommendation] = useState(null);
  const [nextSurprise, setNextSurprise] = useState(null);
  const [likedSongs, setLikedSongs] = useState([]);
  const [trackStats, setTrackStats] = useState({ recommended: new Set(), interacted: new Set(), skipped: new Set() });
  const [trackStartTime, setTrackStartTime] = useState(Date.now());
  
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);

  const [tasteProfile, setTasteProfile] = useState([0.5, 0.5, 0.5, 0.5, 0.5, 0.5]);
  const [orbColor, setOrbColor] = useState("rgba(37, 99, 235, 0.3)"); // default blue
  
  const [activeUser, setActiveUser] = useState(null);
  const [otherUsers, setOtherUsers] = useState([]);

  const [currentView, setCurrentView] = useState("home");
  const [blendSourceTag, setBlendSourceTag] = useState(null);

  // Extract dominant color from album artwork whenever track changes
  useEffect(() => {
    if (!currentTrack) {
        setOrbColor("rgba(37, 99, 235, 0.3)");
        return;
    }
    
    setTrackStartTime(Date.now());
    
    setTrackStats(prev => {
        const nextRec = new Set(prev.recommended);
        nextRec.add(currentTrack.track_id);
        return { ...prev, recommended: nextRec };
    });
    
    const extractAlbumColor = async () => {
        try {
            const res = await axios.get(`https://open.spotify.com/oembed?url=spotify:track:${currentTrack.track_id}`);
            const thumbnailUrl = res.data.thumbnail_url;
            
            const img = new Image();
            img.crossOrigin = "Anonymous";
            img.src = thumbnailUrl;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = 1;
                canvas.height = 1;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, 1, 1);
                const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
                // Brighten the color slightly for the glowing orbs by setting a minimum baseline if it's too dark
                const brighten = (val) => Math.max(val, 50);
                setOrbColor(`rgba(${brighten(r)}, ${brighten(g)}, ${brighten(b)}, 0.4)`); 
            };
            img.onerror = () => {
                setOrbColor("rgba(37, 99, 235, 0.3)"); // Fallback on image blocked
            };
        } catch (err) {
            console.error("Failed to extract oEmbed color", err);
            setOrbColor("rgba(37, 99, 235, 0.3)");
        }
    };
    
    extractAlbumColor();
  }, [currentTrack]);

  useEffect(() => {
    if (activeUser && !currentTrack) {
        const init = async () => {
            try {
                const rec1 = await axios.get('http://localhost:8000/api/recommendation');
                setCurrentTrack(rec1.data);
                triggerAutoplaySync(rec1.data.track_id);
                
                axios.get(`http://localhost:8000/api/recommendation?exclude_id=${rec1.data.track_id}`).then(res => setNextRecommendation(res.data)).catch(()=>{});
                axios.get(`http://localhost:8000/api/surprise?exclude_id=${rec1.data.track_id}`).then(res => setNextSurprise(res.data)).catch(()=>{});
                
                axios.get('http://localhost:8000/api/users').then(res => {
                    setOtherUsers(res.data.filter(u => u.username !== activeUser.username));
                }).catch(err => console.error(err));
            } catch (err) {}
        };
        init();
    }
  }, [activeUser]);

  const fetchRecommendation = async (excludeId = null) => {
    try {
      const endpoint = excludeId ? `http://localhost:8000/api/recommendation?exclude_id=${excludeId}` : 'http://localhost:8000/api/recommendation';
      const res = await axios.get(endpoint);
      triggerAutoplaySync(res.data.track_id);
      setCurrentTrack(res.data);
      if (res.data.taste_profile) {
        setTasteProfile(res.data.taste_profile);
      }
    } catch (err) {
      console.error("Failed to fetch recommendation:", err);
    }
  };

  const fetchSurprise = async (excludeId = null) => {
    try {
      const endpoint = excludeId ? `http://localhost:8000/api/surprise?exclude_id=${excludeId}` : 'http://localhost:8000/api/surprise';
      const res = await axios.get(endpoint);
      triggerAutoplaySync(res.data.track_id);
      setCurrentTrack(res.data);
      if (res.data.taste_profile) {
        setTasteProfile(res.data.taste_profile);
      }
    } catch (err) {
      console.error("Failed to fetch surprise track:", err);
    }
  };

  const handleAction = async (actionType) => {
    if (!currentTrack) return;
    
    // Handle "Prev Track" natively by shifting history
    if (actionType === 'prev') {
        if (trackHistory.length === 0) return; // Can't go back
        const newHistory = [...trackHistory];
        const prevTrack = newHistory.pop();
        
        setTrackHistory(newHistory);
        setCurrentTrack(prevTrack);
        triggerAutoplaySync(prevTrack.track_id);
        
        // We don't send an interaction payload for history traversal
        return;
    }
    
    // For all forward-advancing actions, store the current track in history
    setTrackHistory(prev => [...prev, currentTrack].slice(-50)); // Store last 50
    
    let isSkipOrNext = (actionType === 'skip' || actionType === 'play' || actionType === 'surprise');
    
    if (actionType === 'like') {
      setLikedSongs(prev => prev.some(s => s.track_id === currentTrack.track_id) ? prev : [currentTrack, ...prev]);
    }
    
    const previousTrackId = currentTrack.track_id;
    
    if (isSkipOrNext) {
        const durationPlayed = (Date.now() - trackStartTime) / 1000;
        const wasLikedOrSaved = likedSongs.some(s => s.track_id === previousTrackId) || actionType === 'like';
        
        setTrackStats(prev => {
            const nextInteracted = new Set(prev.interacted);
            const nextSkipped = new Set(prev.skipped);
            
            if (durationPlayed > 10 || wasLikedOrSaved) {
                nextInteracted.add(previousTrackId);
                nextSkipped.delete(previousTrackId);
            } else {
                if (!nextInteracted.has(previousTrackId)) {
                    nextSkipped.add(previousTrackId);
                }
            }
            return { ...prev, interacted: nextInteracted, skipped: nextSkipped };
        });

        setCurrentTrack(null);
    }
    
    // Evaluate pre-loaded tracks immediately to prevent UI stalling
    if (actionType === 'surprise') {
        if (nextSurprise) {
            triggerAutoplaySync(nextSurprise.track_id);
            setCurrentTrack(nextSurprise);
            setNextSurprise(null);
        } else {
            fetchSurprise(previousTrackId);
        }
    } else if (isSkipOrNext) {
        if (nextRecommendation) {
            triggerAutoplaySync(nextRecommendation.track_id);
            setCurrentTrack(nextRecommendation);
            setNextRecommendation(null);
        } else {
            fetchRecommendation(previousTrackId);
        }
    }
    
    try {
      const interactionType = actionType === 'surprise' ? 'skip' : actionType;
      
      const res = await axios.post('http://localhost:8000/api/interaction', {
        action: interactionType,
        track_id: previousTrackId
      });
      if (res.data.taste_profile) {
          setTasteProfile(res.data.taste_profile);
      }
      
      if (actionType === 'surprise') {
          axios.get(`http://localhost:8000/api/surprise?exclude_id=${previousTrackId}`).then(r => setNextSurprise(r.data)).catch(()=>{});
      } else if (isSkipOrNext) {
          axios.get(`http://localhost:8000/api/recommendation?exclude_id=${previousTrackId}`).then(r => setNextRecommendation(r.data)).catch(()=>{});
      } else if (actionType === 'like') {
          axios.get(`http://localhost:8000/api/recommendation?exclude_id=${previousTrackId}`).then(r => setNextRecommendation(r.data)).catch(()=>{});
          axios.get(`http://localhost:8000/api/surprise?exclude_id=${previousTrackId}`).then(r => setNextSurprise(r.data)).catch(()=>{});
      }
    } catch (err) {
      console.error("Failed to log action:", err);
    }
  };

  const calculateTopItem = (type) => {
    const combined = [...likedSongs];
    if (combined.length === 0) return "Analyzing...";
    
    const counts = {};
    let maxItem = "";
    let maxCount = 0;
    
    for (const song of combined) {
        let val = type === 'genre' ? song.genre : song.artist;
        if (!val) continue;
        let cleanVal = val.replace(/[["\]']/g, ''); 
        counts[cleanVal] = (counts[cleanVal] || 0) + 1;
        if (counts[cleanVal] > maxCount) {
            maxCount = counts[cleanVal];
            maxItem = cleanVal;
        }
    }
    return maxCount > 1 ? maxItem : "Keep Exploring...";
  };

  const handleSearch = async (e) => {
    const q = e.target.value;
    setSearchQuery(q);
    if (q.length > 2) {
        try {
            const res = await axios.get(`http://localhost:8000/api/search?query=${q}`);
            setSearchResults(res.data);
        } catch (err) {}
    } else {
        setSearchResults([]);
    }
  };

  const triggerAutoplaySync = (trackId) => {
      const wrapper = document.getElementById('global-iframe-wrapper');
      if (wrapper && trackId) {
          wrapper.innerHTML = `<iframe 
                id="global-iframe-element"
                src="https://open.spotify.com/embed/track/${trackId}?utm_source=generator&theme=0&autoplay=1" 
                width="100%" 
                height="100%" 
                frameBorder="0" 
                allowtransparency="true"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" 
                loading="lazy"
                class="w-full h-full bg-transparent block"
             ></iframe>`;
      }
  };

  const playSearchedTrack = (track) => {
      triggerAutoplaySync(track.track_id);
      if (currentTrack) {
          const durationPlayed = (Date.now() - trackStartTime) / 1000;
          const wasLikedOrSaved = likedSongs.some(s => s.track_id === currentTrack.track_id);
          
          setTrackStats(prev => {
              const nextInteracted = new Set(prev.interacted);
              const nextSkipped = new Set(prev.skipped);
              
              if (durationPlayed > 10 || wasLikedOrSaved) {
                  nextInteracted.add(currentTrack.track_id);
                  nextSkipped.delete(currentTrack.track_id);
              } else {
                  if (!nextInteracted.has(currentTrack.track_id)) {
                      nextSkipped.add(currentTrack.track_id);
                  }
              }
              return { ...prev, interacted: nextInteracted, skipped: nextSkipped };
          });
      }
      setCurrentTrack(track);
      setSearchQuery("");
      setSearchResults([]);
  };

  const getMoodData = () => {
     if (!currentTrack) return { text: "Analyzing...", emoji: "🤔" };
     const g = (currentTrack.genre || "").toLowerCase();
     if (g.includes("rock") || g.includes("metal")) return { text: "Rebellious", emoji: "🤘" };
     if (g.includes("acoustic") || g.includes("folk") || g.includes("country")) return { text: "Cozy & Nostalgic", emoji: "🏕️" };
     if (g.includes("electronic") || g.includes("dance") || g.includes("techno") || g.includes("edm")) return { text: "Energetic", emoji: "🪩" };
     if (g.includes("classical") || g.includes("jazz") || g.includes("blues")) return { text: "Focused", emoji: "☕" };
     if (g.includes("pop")) return { text: "Upbeat", emoji: "✨" };
     if (g.includes("hip-hop") || g.includes("rap")) return { text: "Confident", emoji: "🔥" };
     return { text: "Vibing", emoji: "🎧" };
  };
  const mood = getMoodData();

  const removeLikedSong = (index) => {
      setLikedSongs(prev => prev.filter((_, i) => i !== index));
  };

  // Prepare radar chart data matching backend tensor structure
  const radarData = [
    { subject: 'Dance', A: tasteProfile[0] * 100, fullMark: 100 },
    { subject: 'Energy', A: tasteProfile[1] * 100, fullMark: 100 },
    { subject: 'Loudness', A: tasteProfile[2] * 100, fullMark: 100 },
    { subject: 'Speech', A: tasteProfile[3] * 100, fullMark: 100 },
    { subject: 'Acoustic', A: tasteProfile[4] * 100, fullMark: 100 },
    { subject: 'Valence', A: tasteProfile[5] * 100, fullMark: 100 },
  ];

  if (!activeUser) {
      return (
          <Login onLoginComplete={(userData) => {
              setActiveUser(userData);
              setLikedSongs(userData.liked_songs || []);
              setTasteProfile(userData.taste_profile || [0.5, 0.5, 0.5, 0.5, 0.5, 0.5]);
              setTrackStats({
                  recommended: new Set([...(userData.interacted_songs || []), ...(userData.skipped_songs || [])]),
                  interacted: new Set(userData.interacted_songs || []),
                  skipped: new Set(userData.skipped_songs || [])
              });
          }} />
      );
  }

  return (
    <div className="min-h-screen bg-black flex flex-col items-center pt-24 pb-10 px-4 font-sans text-gray-200 relative overflow-hidden z-0">
      
      {/* Fast Floating Ambient Blurred Orbs (Dynamically Colored via React State) */}
      <div 
        className="absolute top-[10%] left-[20%] w-[500px] h-[500px] rounded-full blur-[130px] animate-blob mix-blend-screen pointer-events-none -z-10 transition-colors duration-[2000ms] ease-in-out"
        style={{ backgroundColor: orbColor }}
      ></div>
      <div 
        className="absolute bottom-[10%] right-[20%] w-[600px] h-[600px] rounded-full blur-[140px] animate-blob animation-delay-4000 mix-blend-screen pointer-events-none -z-10 transition-colors duration-[2000ms] ease-in-out"
        style={{ backgroundColor: orbColor }}
      ></div>

      {/* Top Left Other Users Tracker & Blend Circle */}
      {activeUser && otherUsers.length > 0 && (
          <div className="absolute top-6 left-6 group z-[250] flex items-center gap-3">
              {/* Blend Circle Button */}
              <button 
                  onClick={() => setCurrentView(currentView === 'home' ? 'blend' : 'home')} 
                  className={`w-12 h-12 rounded-full border border-white/20 shadow-2xl flex items-center justify-center transition-all group/btn ${currentView === 'blend' ? 'bg-green-500 text-white' : 'bg-white/10 text-green-400 hover:bg-green-500/80 hover:text-white hover:scale-105 active:scale-95'}`}
                  title={currentView === 'home' ? "Music Blends" : "Back to Home"}
              >
                  {currentView === 'home' ? (
                      <svg className="w-6 h-6 group-hover/btn:animate-spin-slow transition-transform" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
                  ) : (
                      <svg className="w-6 h-6 group-hover/btn:scale-110 transition-transform" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
                  )}
              </button>
              {/* Main Pill (Matches Right Navbar) */}
              <div className="flex items-center gap-4 bg-white/10 backdrop-blur-md pr-5 pl-2 py-2 rounded-full border border-white/20 shadow-2xl hover:bg-white/15 transition-all cursor-default">
                  <div className="flex -space-x-4 ml-1">
                       {otherUsers.slice(0, 3).map((u, i) => (
                           <div key={u.username} className="w-10 h-10 shrink-0 drop-shadow-lg rounded-full border-[1.5px] border-black/40 flex items-center justify-center bg-black/20" style={{ zIndex: 10 - i }}>
                               {LOGOS[u.logo]}
                           </div>
                       ))}
                  </div>
                  <div className="text-left">
                      <div className="text-[10px] text-gray-400 font-extrabold uppercase tracking-widest leading-tight">Other Users</div>
                      <div className="text-base font-extrabold text-white capitalize leading-tight drop-shadow-sm flex items-center gap-1">
                          {otherUsers[0].username}
                          {otherUsers.length > 1 && <span className="text-xs text-gray-400 ml-1">+{otherUsers.length - 1}</span>}
                      </div>
                  </div>
              </div>
              
              {/* Dropdown Menu on Hover */}
              <div className="absolute top-full left-0 mt-3 w-[220px] opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-300 transform translate-y-2 group-hover:translate-y-0">
                  <div className="bg-[#181818]/90 backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl p-2 flex flex-col gap-1">
                      <div className="px-3 py-2 border-b border-white/5 mb-1">
                           <span className="text-xs font-bold text-gray-400 uppercase tracking-widest pl-1">Network Activity</span>
                      </div>
                      {otherUsers.map(u => (
                          <div key={u.username} className="flex items-center gap-3 p-2 hover:bg-white/10 rounded-2xl transition-colors cursor-default">
                              <div className="w-8 h-8 shrink-0">{LOGOS[u.logo]}</div>
                              <div>
                                 <div className="text-sm font-bold text-white capitalize leading-none">{u.username}</div>
                                 <div className="text-[10px] text-gray-400 font-medium mt-0.5 tracking-wide">{u.songs_listened} songs played</div>
                              </div>
                          </div>
                      ))}
                  </div>
              </div>
          </div>
      )}
      
      {/* Top Right User Navbar */}
      <div className="absolute top-6 right-6 flex items-center gap-4 bg-white/10 backdrop-blur-md pl-5 pr-2 py-2 rounded-full border border-white/20 shadow-2xl z-[250] hover:bg-white/15 transition-all group">
         <div className="text-right">
             <div className="text-[10px] text-gray-400 font-extrabold uppercase tracking-widest leading-tight">Listening as</div>
             <div className="text-base font-extrabold text-white capitalize leading-tight drop-shadow-sm">{activeUser.username}</div>
         </div>
         <div className="w-10 h-10 shrink-0 drop-shadow-lg transition-transform group-hover:scale-110">
             {LOGOS[activeUser.logo]}
         </div>
         <button 
             onClick={() => {
                 setActiveUser(null);
                 setCurrentTrack(null);
                 const wrapper = document.getElementById('global-iframe-wrapper');
                 if (wrapper) wrapper.innerHTML = '';
             }}
             className="ml-2 bg-red-500/20 text-red-300 hover:bg-red-500 hover:text-white px-4 py-2 rounded-full text-xs font-bold uppercase transition-all border border-red-500/30 tracking-wider shadow-inner"
         >
             Switch
         </button>
      </div>
      
      <div className="w-full max-w-[1400px] flex flex-col items-center relative">
        
        {currentView === 'home' ? (
        <>
        {/* Title */}
        <div className="flex flex-col items-center mb-10">
            <h1 className="text-5xl md:text-6xl font-extrabold text-white drop-shadow-lg tracking-tight text-center pb-1">
              Crescend<svg className="inline-block w-[0.62em] h-[0.62em] animate-spin drop-shadow-[0_0_15px_rgba(255,255,255,0.3)] ml-[2px]" style={{ animationDuration: '3s' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10" strokeWidth="2" /><circle cx="12" cy="12" r="3" strokeWidth="2" /><circle cx="12" cy="12" r="1" fill="currentColor" /><path d="M4 12A8 8 0 0 1 12 4" strokeOpacity="0.5" strokeWidth="2" /><path d="M20 12A8 8 0 0 1 12 20" strokeOpacity="0.5" strokeWidth="2" /><path d="M6 18A8.5 8.5 0 0 1 6 6" strokeOpacity="0.2" strokeDasharray="3 3" /><path d="M18 6A8.5 8.5 0 0 1 18 18" strokeOpacity="0.2" strokeDasharray="3 3" /></svg>
            </h1>
            <p className="text-sm md:text-base text-gray-400 font-bold tracking-[0.2em] uppercase text-center mt-2">
              A RL-Based Music Recommendation System
            </p>
        </div>

        {/* Global Search Bar */}
        <div className="relative w-full max-w-2xl mb-10 z-[250]">
            <input 
                type="text" 
                value={searchQuery}
                onChange={handleSearch}
                placeholder="Search for any song or artist..."
                className="w-full bg-white/10 backdrop-blur-md border border-white/20 text-white px-6 py-4 rounded-full shadow-2xl outline-none focus:border-blue-400 focus:bg-white/15 transition-all placeholder:text-gray-400"
            />
            {/* Search Dropdown */}
            {searchResults.length > 0 && (
                <div className="absolute top-16 left-0 w-full bg-[#181818]/90 backdrop-blur-xl border border-white/20 rounded-2xl shadow-2xl max-h-[300px] overflow-y-auto custom-scrollbar">
                    {searchResults.map((track, idx) => {
                        const isLiked = likedSongs.some(s => s.track_id === track.track_id);
                        return (
                            <div key={idx} onClick={() => playSearchedTrack(track)} className="p-4 hover:bg-white/10 cursor-pointer border-b border-white/5 flex justify-between items-center transition-colors">
                                <div>
                                    <div className="font-bold text-white flex items-center gap-2">
                                        {track.name}
                                        {isLiked && <span className="text-[10px] bg-red-500/20 text-red-400 px-1.5 py-0.5 rounded border border-red-500/30">LIKED</span>}
                                        {!isLiked && <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-500/30">NEW</span>}
                                    </div>
                                    <div className="text-sm text-gray-400 mt-1">{track.artist.replace(/[["\]']/g, '')}</div>
                                </div>
                                <span className="text-xs text-blue-300 uppercase tracking-widest bg-blue-900/40 px-2 py-1 rounded backdrop-blur-sm border border-blue-400/20">{track.genre}</span>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
        
        {/* 3-Column Layout Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 w-full items-start">
          
          {/* Column 1: Spotify Player (Left) */}
          <div className="flex flex-col h-[700px]">
            <SpotifyPlayer track={currentTrack} onAction={handleAction} blendSourceTag={blendSourceTag} />
          </div>

          {/* Column 2: Middle List */}
          <div className="flex flex-col gap-6 h-[700px]">
            {/* Liked Songs */}
            <div className="bg-white/5 backdrop-blur-xl rounded-2xl p-6 shadow-2xl border border-white/10 flex-1 flex flex-col overflow-hidden transition-all duration-300 hover:bg-white/10 group">
              <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2 border-b border-white/10 pb-3">
                <svg className="w-6 h-6 text-red-500" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clipRule="evenodd" /></svg>
                Liked Songs ({likedSongs.length})
              </h2>
              <div className="flex-1 overflow-y-auto pr-2 space-y-3 custom-scrollbar">
                {likedSongs.length === 0 ? (
                  <p className="text-gray-400 italic text-sm mt-4 text-center">No liked songs yet...</p>
                ) : (
                  likedSongs.map((song, i) => (
                    <div key={i} onClick={() => playSearchedTrack(song)} className="cursor-pointer bg-white/5 backdrop-blur-md p-3 rounded-xl flex justify-between items-center hover:bg-white/10 transition-all duration-300 border border-white/5 transform hover:-translate-y-0.5 hover:shadow-lg item-group">
                      <div className="overflow-hidden mr-4 flex-1">
                        <p className="font-bold text-sm truncate text-white">{song.name}</p>
                        <p className="text-xs text-gray-300 truncate tracking-wide">{song.artist.replace(/[["\]']/g, '')}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-gray-200 bg-black/30 font-semibold px-2 py-1 rounded-md border border-white/10 capitalize">{song.genre}</span>
                        <button onClick={(e) => { e.stopPropagation(); removeLikedSong(i); }} className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-500/20 rounded-full transition-all opacity-100 lg:opacity-0 hover:!opacity-100 lg:group-hover:opacity-100 focus:opacity-100 cursor-pointer">
                           <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Column 3: Graph and Analytics (Right) */}
          <div className="flex flex-col gap-6 h-[700px]">
            {/* Visual Taste Indicator (Radar Chart) */}
            <div className="bg-white/5 backdrop-blur-xl rounded-2xl p-6 shadow-2xl border border-white/10 flex flex-col h-[280px] transition-all duration-300 hover:bg-white/10">
              <h2 className="text-xl font-bold text-white mb-2 flex items-center justify-between border-b border-white/10 pb-3">
                <span className="flex items-center gap-2">
                   <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                   Your Vibe
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300/80 bg-blue-500/10 px-2.5 py-1 rounded-full border border-blue-500/20 shadow-inner">
                   Live Data
                </span>
              </h2>
              <div className="flex-1 w-full -ml-4">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="75%" data={radarData}>
                    <PolarGrid stroke="rgba(255,255,255,0.15)" />
                    <PolarAngleAxis dataKey="subject" tick={{ fill: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: 500 }} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                    <Radar
                      name="User Taste Tensor"
                      dataKey="A"
                      stroke="#ffffff"
                      strokeWidth={3}
                      fill="#ffffff"
                      fillOpacity={0.4}
                      animationDuration={1500}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Your Mood Box */}
            <div className="bg-white/5 backdrop-blur-xl rounded-2xl p-4 shadow-2xl border border-white/10 flex items-center gap-4 transition-all duration-300 hover:bg-white/10">
               <div className="text-4xl drop-shadow-lg">{mood.emoji}</div>
               <div>
                  <div className="text-[10px] text-gray-400 uppercase tracking-widest font-bold mb-0.5">Your Mood</div>
                  <div className="text-lg font-extrabold text-white capitalize drop-shadow-sm">{mood.text}</div>
               </div>
            </div>

            {/* Analytics List Below Graph */}
            <div className="bg-white/5 backdrop-blur-xl rounded-2xl p-5 shadow-2xl border border-white/10 flex-1 flex flex-col justify-center gap-3 transition-all duration-300 hover:bg-white/10">
              <h2 className="text-base font-bold text-white mb-1 border-b border-white/10 pb-2">Your Stats</h2>
              
              <div className="bg-white/5 rounded-xl p-3 flex flex-col gap-2 border border-white/5 hover:bg-white/10 transition-colors">
                <div className="flex justify-between items-center w-full gap-2">
                   <div className="flex-1 bg-blue-500/10 rounded-lg p-2 flex flex-col items-center justify-center border border-blue-500/20">
                      <span className="text-blue-400 text-lg font-bold">{trackStats.interacted.size + trackStats.skipped.size}</span>
                      <span className="text-[8px] text-blue-300/70 uppercase font-bold text-center mt-0.5 tracking-wider">Total</span>
                   </div>
                   <div className="flex-1 bg-green-500/10 rounded-lg p-2 flex flex-col items-center justify-center border border-green-500/20">
                      <span className="text-green-400 text-lg font-bold">{trackStats.interacted.size}</span>
                      <span className="text-[8px] text-green-300/70 uppercase font-bold text-center mt-0.5 tracking-wider">Interact</span>
                   </div>
                   <div className="flex-1 bg-red-500/10 rounded-lg p-2 flex flex-col items-center justify-center border border-red-500/20">
                      <span className="text-red-400 text-lg font-bold">{trackStats.skipped.size}</span>
                      <span className="text-[8px] text-red-300/70 uppercase font-bold text-center mt-0.5 tracking-wider">Skipped</span>
                   </div>
                </div>
              </div>
              
              <div className="bg-white/5 rounded-xl p-3 flex justify-between items-center border border-white/5 hover:bg-white/10 transition-colors">
                <div className="flex-1 pr-2">
                  <div className="text-xs text-purple-300 font-semibold drop-shadow-sm">Favorite Genre</div>
                  <div className="text-base font-bold text-white capitalize drop-shadow-md break-words leading-tight">{calculateTopItem('genre')}</div>
                </div>
                <div className="w-10 h-10 shrink-0 flex items-center justify-center bg-purple-500/20 rounded-xl border border-purple-500/20 text-purple-400 shadow-inner">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" /></svg>
                </div>
              </div>
              
              <div className="bg-white/5 rounded-xl p-3 flex justify-between items-center border border-white/5 hover:bg-white/10 transition-colors">
                <div className="flex-1 pr-2">
                  <div className="text-xs text-pink-300 font-semibold drop-shadow-sm">Favorite Artist</div>
                  <div className="text-base font-bold text-white capitalize drop-shadow-md break-words leading-tight">{calculateTopItem('artist')}</div>
                </div>
                <div className="w-10 h-10 shrink-0 flex items-center justify-center bg-pink-500/20 rounded-xl border border-pink-500/20 text-pink-400 shadow-inner">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                </div>
              </div>

            </div>
          </div>

        </div>
        </>
        ) : (
           <BlendNetwork 
              activeUser={activeUser} 
              onPlayTrack={(track, otherUser) => { 
                  triggerAutoplaySync(track.track_id);
                  setCurrentTrack(track); 
                  setBlendSourceTag("Blend with " + otherUser); 
              }} 
              onGoBack={() => setCurrentView('home')} 
           />
        )}

        {/* Mini Floating Player for Blend View */}
        {currentView === 'blend' && currentTrack && (
            <SpotifyPlayer track={currentTrack} onAction={handleAction} isMini={true} blendSourceTag={blendSourceTag} />
        )}
      </div>

      {/* Global Seamless Iframe Container (Never unmounts = seamless audio across views) */}
      <div 
         id="global-iframe-wrapper" 
         className="fixed top-0 left-0 z-[200] pointer-events-auto shadow-2xl transition-opacity duration-300"
         style={{ display: 'none', opacity: 0 }}
      ></div>
    </div>
  );
}

export default App;
