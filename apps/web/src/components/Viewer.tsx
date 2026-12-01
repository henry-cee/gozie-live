import {useEffect,useState} from "react";
import {Download,Radio,Users,Video} from "lucide-react";
import {apiRequest} from "../lib/api";
import HlsPlayer from "./HlsPlayer";

type Recording={id:string;provider_type:string;status:string;expires_at:string;size_bytes:number|null;audio_available?:number|boolean};
type OnAirAsset={id:string;asset_kind:"image"|"video"|"audio";content_type:string;file_name:string;fileUrl:string;audioMuted:boolean};
type PublicSession={session:{id:string;title:string;status:string;scheduled_at:string|null;ended_at:string|null};recordings:Recording[];programmeAvailable:boolean;playbackUrl:string|null;onAirAsset:OnAirAsset|null;liveAudioMuted:boolean};
type Join={presenceId:string;session:{id:string;title:string;status:string};programmeAvailable:boolean;playbackUrl:string|null};

function OnAirMedia({asset}:{asset:OnAirAsset}){
 return <div className="programme-player on-air-media-player">
  <div className="on-air-media-label"><Radio size={14}/> NOW ON SCREEN · {asset.file_name}</div>
  {asset.asset_kind==="image"?<img src={asset.fileUrl} alt={asset.file_name}/>:asset.asset_kind==="video"?
   <video key={asset.id} src={asset.fileUrl} controls autoPlay playsInline muted={asset.audioMuted} aria-label={asset.file_name}/>: 
   <audio key={asset.id} src={asset.fileUrl} controls autoPlay muted={asset.audioMuted} aria-label={asset.file_name}/>}
 </div>;
}
export default function Viewer({code}:{code:string}){
 const replayRecording=data?.session.status==="ended"?data.recordings.find(r=>r.provider_type==="r2"&&String(r.status).toUpperCase()==="READY"):undefined;
 const [data,setData]=useState<PublicSession|null>(null);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(true);

 useEffect(()=>{
  let active=true;
  let heartbeatTimer:number|null=null;
  let refreshTimer:number|null=null;
  if(!code){setError("This viewer link is incomplete.");setBusy(false);return;}
  const start=async()=>{
   try{
    const joined=await apiRequest<Join>("/v1/join/viewer",{method:"POST",body:JSON.stringify({code})});
    if(!active)return;
    const state=await apiRequest<PublicSession>("/v1/public/session?code="+encodeURIComponent(code));
    if(active)setData(state);
    heartbeatTimer=window.setInterval(()=>{
     void apiRequest("/v1/viewer/heartbeat",{method:"POST",body:JSON.stringify({code,presenceId:joined.presenceId})}).catch(()=>{});
    },20000);
    refreshTimer=window.setInterval(()=>{
     void apiRequest<PublicSession>("/v1/public/session?code="+encodeURIComponent(code)).then(result=>{if(active)setData(result);}).catch(()=>{});
    },4000);
   }catch(reason){
    if(active)setError(reason instanceof Error?reason.message:"This viewer link is invalid or expired.");
   }finally{if(active)setBusy(false);}
  };
  void start();
  return()=>{active=false;if(heartbeatTimer!==null)window.clearInterval(heartbeatTimer);if(refreshTimer!==null)window.clearInterval(refreshTimer);};
 },[code]);

 return <main className="viewer-page viewer-shell">
  <header className="camera-header"><div className="brand-mark"><Radio/></div><div><b>GOZIE LIVE</b><small>Live viewer</small></div><span className="status-pill">VIEWER</span></header>
  <section className="viewer-content">
   {busy?<div className="empty-state"><Radio/><h2>Connecting to broadcast…</h2></div>:error?<div className="inline-error">{error}</div>:data?<>
    <div className="viewer-title"><span className="eyebrow">PUBLIC BROADCAST</span><h1>{data.session.title}</h1><p>{data.session.status==="live"?"The host is broadcasting now.":data.session.status==="ended"?"This broadcast has ended. Available recordings remain accessible until their expiry date.":"The host has not started this broadcast yet."}</p></div>
    {data.session.status==="ended"&&data.session.status==="ended"&&replayRecording?
     <div className="programme-player recorded-session-player"><div className="on-air-media-label"><Radio size={14}/> FULL SESSION REPLAY · FROM THE BEGINNING</div>
      <video controls playsInline preload="metadata" src={"/v1/public/recordings/play?code="+encodeURIComponent(code)+"&id="+encodeURIComponent(replayRecording.id)} aria-label={data.session.title+" full-session replay"}/>
      <small>Use the timeline to seek through the saved broadcast.</small>
     </div>:
     data.session.status==="ended"?<div className="programme-player"><div className="player-offline"><Radio size={38}/><b>Preparing your full-session replay</b><span>The recording is still being transferred to the private R2 library. Refresh shortly to play from the beginning.</span></div></div>:data.onAirAsset?<OnAirMedia asset={data.onAirAsset}/>:data.programmeAvailable&&data.playbackUrl?<HlsPlayer src={data.playbackUrl} title={data.session.title} muted={data.liveAudioMuted}/> :
     <div className="programme-player"><div className="player-offline"><Radio size={38}/><b>{data.session.status==="ended"?"Broadcast ended":"Programme not live yet"}</b><span>{data.session.status==="ended"?"The saved full-session replay is still being prepared.":"The final programme will appear here when the host starts the broadcast."}</span></div></div>}
    <div className="viewer-status-row"><Users size={16}/><span>Viewer-only access · this link cannot publish cameras or access the host studio.</span></div>
    {data.recordings.length>0&&<section className="recordings-public"><h2><Video size={17}/> Available recordings</h2>
     {data.recordings.map(recording=><div className="public-recording" key={recording.id}><div><b>Programme recording</b><small>{recording.status} · available until {new Date(recording.expires_at).toLocaleString()}</small></div>
      <div className="public-recording-actions"><a className="secondary-button" href={"/v1/public/recordings/download?code="+encodeURIComponent(code)+"&id="+encodeURIComponent(recording.id)}><Download size={14}/> Video</a>{Boolean(recording.audio_available)&&<a className="secondary-button" href={"/v1/public/recordings/download?code="+encodeURIComponent(code)+"&id="+encodeURIComponent(recording.id)+"&format=audio"}><Download size={14}/> Mixed audio</a>}</div>
     </div>)}
    </section>}
   </>:null}
  </section>
  <footer className="public-footer">Powered by GOZIE LIVE</footer>
 </main>;
}
