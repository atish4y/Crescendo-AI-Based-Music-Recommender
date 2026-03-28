import React from 'react';

const SpotifyPlayer = ({ track, onAction, isMini, blendSourceTag }) => {
  const getGenreColorClass = (genre) => {
    if (!genre) return "text-white";
    const g = genre.toLowerCase();
    if (g.includes("rock") || g.includes("metal")) return "text-red-400 group-hover:text-red-300";
    if (g.includes("acoustic") || g.includes("folk") || g.includes("country")) return "text-green-400 group-hover:text-green-300";
    if (g.includes("electronic") || g.includes("dance") || g.includes("techno") || g.includes("edm")) return "text-purple-400 group-hover:text-purple-300";
    if (g.includes("classical") || g.includes("jazz") || g.includes("blues")) return "text-amber-400 group-hover:text-amber-300";
    if (g.includes("pop")) return "text-pink-400 group-hover:text-pink-300";
    if (g.includes("hip-hop") || g.includes("rap")) return "text-orange-400 group-hover:text-orange-300";
    return "text-blue-300 group-hover:text-blue-200";
  };

  const placeholderRef = React.useRef(null);

  React.useEffect(() => {
      let animationFrameId;
      const updateRect = () => {
          const wrapper = document.getElementById('global-iframe-wrapper');
          const iframe = document.getElementById('global-iframe-element');
          
          if (placeholderRef.current && wrapper && iframe) {
              const rect = placeholderRef.current.getBoundingClientRect();
              wrapper.style.display = 'block';
              wrapper.style.opacity = '1';
              wrapper.style.transform = `translate3d(${rect.left}px, ${rect.top}px, 0)`;
              wrapper.style.width = `${rect.width}px`;
              wrapper.style.height = `${rect.height}px`;
              iframe.style.borderRadius = isMini ? '1.2rem' : '1rem';
          }
          
          if (track) {
              animationFrameId = requestAnimationFrame(updateRect);
          }
      };
      
      if (track) {
         updateRect();
      }
      
      return () => {
         if (animationFrameId) cancelAnimationFrame(animationFrameId);
         const wrapper = document.getElementById('global-iframe-wrapper');
         if (wrapper) wrapper.style.opacity = '0';
      };
  }, [track, isMini]);

  if (isMini) {
    if (!track) return null;
    return (
      <div className="w-full fixed bottom-6 left-1/2 transform -translate-x-1/2 max-w-3xl bg-[#121212]/90 backdrop-blur-3xl border border-white/20 p-2 shadow-2xl rounded-[1.5rem] z-50 animate-fade-in flex flex-col gap-1 hover:bg-white/10 transition-colors duration-300">
         {blendSourceTag && (
             <div className="text-[10px] font-extrabold uppercase tracking-widest text-green-400 px-3 drop-shadow-sm flex items-center gap-1.5 mt-1">
                 <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                 Playing from {blendSourceTag}
             </div>
         )}
         <div ref={placeholderRef} className="w-full h-[80px] rounded-[1.2rem] opacity-0 pointer-events-none" />
      </div>
    );
  }

  return (
    <div className="w-full h-full bg-white/5 backdrop-blur-xl rounded-2xl p-6 shadow-2xl border border-white/10 flex flex-col items-center transition-all duration-300 hover:bg-white/10 group/player">
      
      {track ? (
        <div className="w-full flex flex-col items-center gap-4 animate-fade-in transition-all duration-500 flex-1 justify-center relative">
          
          <div className="text-center w-full bg-white/5 backdrop-blur-md py-2.5 px-6 rounded-2xl mb-2 border border-white/10 shadow-inner group transition-all duration-300 hover:bg-white/10">
            {blendSourceTag ? (
                <div className="flex flex-col items-center gap-1">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-green-400 bg-green-500/20 px-3 py-1 rounded-full border border-green-500/30">Playing from {blendSourceTag}</span>
                    <span className={`text-sm font-extrabold capitalize mt-1 tracking-wider drop-shadow-sm transition-colors ${getGenreColorClass(track.genre)}`}>{track.genre || "Unknown"}</span>
                </div>
            ) : (
                <>
                  <span className="text-sm text-gray-300 font-medium tracking-wide">Genre Analysis: </span>
                  <span className={`text-sm font-extrabold capitalize ml-1 tracking-wider drop-shadow-sm transition-colors ${getGenreColorClass(track.genre)}`}>{track.genre || "Unknown"}</span>
                </>
            )}
          </div>

          <div className="w-full relative bg-white/5 backdrop-blur-3xl border border-white/10 rounded-[1.5rem] p-3 shadow-[0_8px_30px_rgb(0,0,0,0.5)] hover:bg-white/10 hover:border-white/20 transition-all duration-300 mb-4">
            <div ref={placeholderRef} className="w-full h-[352px] rounded-[1rem] opacity-0 pointer-events-none" />
          </div>
          
          <div className="grid grid-cols-2 gap-3 xl:gap-4 w-full mt-2">
            <button onClick={() => onAction('like')} className="px-3 py-3.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-bold rounded-2xl hover:-translate-y-1 active:scale-95 transition-all border border-red-500/30 flex justify-center items-center gap-2 shadow-lg backdrop-blur-sm group whitespace-nowrap">
              <svg className="w-5 h-5 group-hover:scale-110 transition-transform" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clipRule="evenodd" /></svg>
              <span className="text-sm xl:text-base">Like</span>
            </button>
            <button onClick={() => onAction('surprise')} className="px-3 py-3.5 bg-fuchsia-500/20 hover:bg-fuchsia-500/30 text-white font-bold rounded-2xl hover:-translate-y-1 hover:shadow-[0_0_15px_rgba(217,70,239,0.4)] active:scale-95 transition-all duration-300 flex justify-center items-center gap-2 shadow-xl backdrop-blur-md border border-fuchsia-400/30 group whitespace-nowrap">
              <span className="text-sm xl:text-base">Surprise Me!</span>
              <svg className="w-5 h-5 group-hover:scale-110 transition-transform hidden sm:block text-fuchsia-300" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143z" /></svg>
            </button>
            <button onClick={() => onAction('prev')} className="px-3 py-3.5 bg-blue-500/20 hover:bg-blue-500/30 text-white font-bold rounded-2xl hover:-translate-y-1 hover:shadow-[0_0_15px_rgba(59,130,246,0.4)] active:scale-95 transition-all duration-300 flex justify-center items-center gap-2 shadow-xl backdrop-blur-md border border-blue-400/30 group whitespace-nowrap">
              <svg className="w-5 h-5 group-hover:-translate-x-1 transition-transform hidden sm:block" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
              <span className="text-sm xl:text-base">Prev Track</span>
            </button>
            <button onClick={() => onAction('skip')} className="px-3 py-3.5 bg-white/5 hover:bg-white/10 text-gray-300 font-bold rounded-2xl hover:-translate-y-1 active:scale-95 transition-all border border-white/20 flex justify-center items-center gap-2 shadow-lg backdrop-blur-sm group whitespace-nowrap">
              <span className="text-sm xl:text-base">Next Track</span>
              <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 gap-8 flex-1">
          <div className="relative flex justify-center items-center">
            <div className="absolute inset-0 bg-blue-500/20 blur-xl rounded-full animate-pulse"></div>
            <div className="w-20 h-20 border-4 border-white/10 border-t-blue-400 rounded-full animate-spin z-10"></div>
            <div className="absolute w-12 h-12 border-4 border-white/10 border-b-indigo-400 rounded-full animate-spin-reverse z-10"></div>
          </div>
          <div className="text-blue-300 font-semibold text-xl text-center opacity-90 animate-pulse tracking-wide drop-shadow-md">
            The Deep Q-Network is exploring...<br/>
            <span className="text-sm text-gray-400 font-medium">Extracting acoustic tensors</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default SpotifyPlayer;
