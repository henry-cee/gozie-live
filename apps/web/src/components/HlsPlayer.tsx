import {useEffect,useRef,useState} from "react";
import Hls from "hls.js";
import {Radio,Volume2,RefreshCw} from "lucide-react";

export default function HlsPlayer({src,title="GOZIE LIVE programme",muted=false}:{src:string;title?:string;muted?:boolean}){
 const video=useRef<HTMLVideoElement>(null);
 const hlsRef=useRef<Hls|null>(null);
 const retryTimer=useRef<number|null>(null);
 const [error,setError]=useState("");
 const [playing,setPlaying]=useState(false);
 const [connection,setConnection]=useState("Connecting");
 useEffect(()=>{
  const element=video.current;
  if(!element||!src)return;
  let hls:Hls|null=null;
  let retries=0;
  setError("");setPlaying(false);setConnection("Connecting");
  const clearRetry=()=>{if(retryTimer.current!==null){window.clearTimeout(retryTimer.current);retryTimer.current=null;}};
  const tryReconnect=()=>{
   if(!hls||!navigator.onLine)return;
   clearRetry();
   setConnection("Reconnecting");
   hls.startLoad();
  };
  if(Hls.isSupported()){
   hls=new Hls({
    lowLatencyMode:true,enableWorker:true,backBufferLength:90,
    liveSyncDurationCount:3,liveMaxLatencyDurationCount:10,maxLiveSyncPlaybackRate:1.1,
    maxBufferLength:30,maxMaxBufferLength:60,
    manifestLoadingMaxRetry:8,manifestLoadingRetryDelay:1000,manifestLoadingMaxRetryTimeout:30000,
    levelLoadingMaxRetry:8,levelLoadingRetryDelay:1000,levelLoadingMaxRetryTimeout:30000,
    fragLoadingMaxRetry:10,fragLoadingRetryDelay:1000,fragLoadingMaxRetryTimeout:30000
   });
   hlsRef.current=hls;
   hls.loadSource(src);hls.attachMedia(element);
   hls.on(Hls.Events.MANIFEST_PARSED,()=>setConnection("Connected"));
   hls.on(Hls.Events.ERROR,(_event,data)=>{
    if(!data.fatal){if(data.type===Hls.ErrorTypes.NETWORK_ERROR)setConnection("Network retry");return;}
    if(data.type===Hls.ErrorTypes.NETWORK_ERROR){
     retries++;
     if(retries<=10){
      setConnection("Reconnecting");
      clearRetry();
      retryTimer.current=window.setTimeout(tryReconnect,Math.min(12000,750*retries));
     }else setError("The network connection is still unavailable. Use reconnect when your connection returns.");
    }else if(data.type===Hls.ErrorTypes.MEDIA_ERROR){
     setConnection("Recovering playback");hls?.recoverMediaError();
    }else{
     setError("The live programme cannot be loaded right now.");setConnection("Disconnected");
    }
   });
  }else if(element.canPlayType("application/vnd.apple.mpegurl")){
   element.src=src;setConnection("Connected");
  }else{
   setError("This browser does not support HLS playback.");setConnection("Unsupported");
  }
  const online=()=>{retries=0;setError("");tryReconnect();};
  const offline=()=>setConnection("Offline");
  window.addEventListener("online",online);window.addEventListener("offline",offline);
  return()=>{
   clearRetry();window.removeEventListener("online",online);window.removeEventListener("offline",offline);
   hls?.destroy();hlsRef.current=null;element.pause();element.removeAttribute("src");element.load();
  };
 },[src]);
 useEffect(()=>{if(video.current)video.current.muted=muted;},[muted]);
 function reconnect(){
  setError("");setConnection(navigator.onLine?"Reconnecting":"Offline");
  hlsRef.current?.stopLoad();hlsRef.current?.startLoad();
  const el=video.current;if(el){void el.play().catch(()=>{});}
 }
 return <div className="hls-player">
  <video ref={video} controls playsInline autoPlay muted={muted} onPlaying={()=>{setPlaying(true);setConnection("Connected");}} onWaiting={()=>{setPlaying(false);setConnection("Buffering");}} aria-label={title}/>
  {!playing&&<div className="hls-player-overlay"><Radio size={28}/><b>{error||"Waiting for the programme…"}</b><span>Connection: {connection}</span><button type="button" className="secondary-button" onClick={reconnect}><RefreshCw size={14}/> Reconnect</button></div>}
  <div className="hls-player-audio"><Volume2 size={13}/> {muted?"Live programme audio muted":"Live HLS programme"} · {connection}</div>
 </div>;
}
