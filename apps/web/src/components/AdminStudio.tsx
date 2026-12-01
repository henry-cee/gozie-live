import {useEffect,useMemo,useState} from "react";
import {Camera,Copy,Download,LogOut,Menu,Mic,MicOff,Moon,Play,Plus,Radio,RefreshCw,Settings,Share2,Square,Sun,Upload,Users,Video} from "lucide-react";
import {QRCodeSVG} from "qrcode.react";
import {apiRequest} from "../lib/api";
import RealtimeKitRoom from "./RealtimeKitRoom";
import HlsPlayer from "./HlsPlayer";

type Session={
 id:string;title:string;status:string;scheduled_at:string|null;live_started_at?:string|null;ended_at?:string|null;
 playback_url?:string|null;on_air_asset_id?:string|null;on_air_audio_muted?:number;live_audio_muted?:number;
};
type CameraRow={id:string;display_name:string;status:string;audio_muted:boolean;realtimekit_participant_id?:string|null};
type Asset={id:string;asset_kind:string;content_type:string;file_name:string;created_at?:string};
type Recording={id:string;provider_type:string;status:string;created_at:string;expires_at:string;size_bytes:number|null;deleted_at:string|null;audio_available?:number|boolean};
type Detail={
 session:Session;contributors:CameraRow[];assets:Asset[];recordings:Recording[];
 viewerCount:number;activeCameraSlots:number;mediaEngine:string;programmeAvailable:boolean;playbackUrl:string|null;
};
type Shares={contributorUrl:string;viewerUrl:string};
type Health={database:string;r2:string;realtimeKit:string};

function StudioOnAirMedia({asset,sessionId,audioMuted}:{asset:Asset;sessionId:string;audioMuted:boolean}){
 const src="/v1/sessions/"+encodeURIComponent(sessionId)+"/assets/"+encodeURIComponent(asset.id)+"/file";
 return <div className="programme-player on-air-media-player">
  <div className="on-air-media-label"><Radio size={14}/> ADMIN PREVIEW · {asset.file_name}</div>
  {asset.asset_kind==="image"?<img src={src} alt={asset.file_name}/>:asset.asset_kind==="video"?
   <video key={asset.id} src={src} controls playsInline muted={audioMuted} aria-label={asset.file_name}/>: 
   <audio key={asset.id} src={src} controls muted={audioMuted} aria-label={asset.file_name}/>}
 </div>;
}
export default function AdminStudio({userEmail,onSignOut}:{userEmail:string;onSignOut:()=>void}){
 const [sessions,setSessions]=useState<Session[]>([]);
 const [selectedId,setSelectedId]=useState("");
 const [detail,setDetail]=useState<Detail|null>(null);
 const [title,setTitle]=useState("");
 const [schedule,setSchedule]=useState("");
 const [shares,setShares]=useState<Shares|null>(null);
 const [hostToken,setHostToken]=useState("");
 const [busy,setBusy]=useState(false);
 const [recordingBusy,setRecordingBusy]=useState(false);
 const [error,setError]=useState("");
 const [message,setMessage]=useState("");
 const [showShares,setShowShares]=useState(false);
 const [health,setHealth]=useState<Health|null>(null);
 const [showNewSession,setShowNewSession]=useState(false);
 const [drawerOpen,setDrawerOpen]=useState(false);
 const [theme,setTheme]=useState<"dark"|"light">(()=>{
  try{return window.localStorage.getItem("gozie-live-theme")==="light"?"light":"dark";}catch{return "dark";}
 });
 const [accent,setAccent]=useState(()=>{
  try{
   const saved=window.localStorage.getItem("gozie-live-accent");
   return saved&&/^#[0-9a-f]{6}$/i.test(saved)?saved:"#ff0033";
  }catch{return "#ff0033";}
 });
 const [activePanel,setActivePanel]=useState<"studio"|"settings">("studio");
 const [autoRecordingSessionId,setAutoRecordingSessionId]=useState("");

 useEffect(()=>{
  try{
   window.localStorage.setItem("gozie-live-theme",theme);
   window.localStorage.setItem("gozie-live-accent",accent);
  }catch{/* Appearance remains active for this session if storage is unavailable. */}
 },[theme,accent]);

 const refreshSessions=async()=>{
  const rows=await apiRequest<Session[]>("/v1/sessions");
  setSessions(rows);
  if(!selectedId&&rows.length)setSelectedId(rows[0].id);
 };
 const refreshDetail=async(id=selectedId)=>{
  if(!id){setDetail(null);return;}
  const result=await apiRequest<Detail>("/v1/sessions/"+id);
  setDetail(result);
 };
 useEffect(()=>{void refreshSessions().catch(e=>setError(e.message));},[]);
 useEffect(()=>{
  let active=true;
  apiRequest<Health>("/health").then(result=>{if(active)setHealth(result);}).catch(()=>{});
  return()=>{active=false;};
 },[]);
 useEffect(()=>{
  setDetail(null);setShares(null);setShowShares(false);setHostToken("");setAutoRecordingSessionId("");
  setActivePanel("studio");
  if(!selectedId)return;
  let active=true;
  const load=async()=>{
   try{
    const result=await apiRequest<Detail>("/v1/sessions/"+selectedId);
    if(active)setDetail(result);
   }catch(reason){if(active)setError(reason instanceof Error?reason.message:"Could not load session.");}
  };
  void load();
  const timer=window.setInterval(()=>{if(active)void load();},8000);
  return()=>{active=false;window.clearInterval(timer);};
 },[selectedId]);

 useEffect(()=>{
  if(!selectedId||detail?.session.status!=="live"||hostToken)return;
  let active=true;
  apiRequest<{authToken:string}>("/v1/sessions/"+selectedId+"/owner-token",{method:"POST"})
   .then(result=>{if(active)setHostToken(result.authToken);})
   .catch(reason=>{if(active)setError(reason instanceof Error?reason.message:"Could not reconnect the host meeting.");});
  return()=>{active=false;};
 },[selectedId,detail?.session.status,hostToken]);

 const activeCameraCount=useMemo(()=>detail?.contributors.filter(c=>c.status!=="disconnected"&&c.status!=="removed").length??0,[detail]);
 const liveRecording=detail?.recordings.find(r=>!r.deleted_at&&["INVOKED","RECORDING","UPLOADING","PROCESSING"].includes((r.status||"").toUpperCase()));

 async function createSession(event:React.FormEvent){
  event.preventDefault();setBusy(true);setError("");setMessage("");
  try{
   const result=await apiRequest<{session:Session;contributorUrl:string;viewerUrl:string}>("/v1/sessions",{
    method:"POST",body:JSON.stringify({title,scheduledAt:schedule?new Date(schedule).toISOString():null})
   });
   setTitle("");setSchedule("");setShowNewSession(false);setDrawerOpen(false);setActivePanel("studio");setSessions(current=>[result.session,...current]);setSelectedId(result.session.id);
   setShares({contributorUrl:result.contributorUrl,viewerUrl:result.viewerUrl});setShowShares(true);setMessage("Your session has been created.");
  }catch(reason){setError(reason instanceof Error?reason.message:"Could not create a session.");}
  finally{setBusy(false);}
 }
 async function getLinks(){
  if(!selectedId)return;
  setError("");setMessage("");
  try{const result=await apiRequest<Shares>("/v1/sessions/"+selectedId+"/share-links",{method:"POST"});setShares(result);setShowShares(true);setMessage("New contributor and viewer links created. Older links are now invalid.");}
  catch(reason){setError(reason instanceof Error?reason.message:"Could not generate share links.");}
 }
 async function copyLink(value:string){
  try{await navigator.clipboard.writeText(value);setMessage("Link copied.");}
  catch{setMessage(value);}
 }
 async function start(){
  if(!selectedId)return;
  setBusy(true);setError("");setMessage("");
  try{
   const result=await apiRequest<{hostAuthToken:string;message:string}>("/v1/sessions/"+selectedId+"/start",{method:"POST"});
   setHostToken(result.hostAuthToken);setMessage(result.message);await refreshDetail();await refreshSessions();
  }catch(reason){setError(reason instanceof Error?reason.message:"Could not start the broadcast.");}
  finally{setBusy(false);}
 }
 async function end(){
  if(!selectedId||!window.confirm("End this broadcast? Contributors will no longer be able to join."))return;
  setBusy(true);setError("");
  try{
   const result=await apiRequest<{recordingAvailable:boolean;recordingRetentionUntil:string}>("/v1/sessions/"+selectedId+"/end",{method:"POST"});
   setHostToken("");setMessage(result.recordingAvailable?"Broadcast ended. The composite recording is being finalized.":"Broadcast ended.");
   await refreshDetail();await refreshSessions();
  }catch(reason){setError(reason instanceof Error?reason.message:"Could not end the broadcast.");}
  finally{setBusy(false);}
 }
 async function startRecording(automatic=false){
  if(!selectedId||recordingBusy)return;
  if(automatic){
   if(autoRecordingSessionId===selectedId||liveRecording)return;
   setAutoRecordingSessionId(selectedId);
  }
  setRecordingBusy(true);setError("");
  try{
   const result=await apiRequest<{recordingId:string;status:string;alreadyRecording?:boolean}>("/v1/sessions/"+selectedId+"/recording/start",{method:"POST"});
   setMessage(automatic
    ? "Automatic composite recording is "+result.status.toLowerCase()+". Stereo mixed audio export is enabled."
    : "Composite recording requested ("+result.status+"). Stereo mixed audio export is enabled.");
   await refreshDetail();
  }catch(reason){
   if(automatic)setAutoRecordingSessionId("");
   setError(reason instanceof Error?reason.message:"Could not start recording.");
  }finally{setRecordingBusy(false);}
 }
 async function stopRecording(){
  if(!selectedId)return;
  setRecordingBusy(true);setError("");
  try{
   const result=await apiRequest<{downloadReady:boolean;status:string}>("/v1/sessions/"+selectedId+"/recording/stop",{method:"POST"});
   setMessage(result.downloadReady?"Recording finalized and ready to download.":"Recording stop requested; the file may still be processing.");
   await refreshDetail();
  }catch(reason){setError(reason instanceof Error?reason.message:"Could not stop recording.");}
  finally{setRecordingBusy(false);}
 }
 async function muteContributor(contributor:CameraRow){
  try{
   const next=!contributor.audio_muted;
   const result=await apiRequest<{applied:boolean;message:string}>("/v1/sessions/"+selectedId+"/production",{
    method:"POST",body:JSON.stringify({command:"mute-contributor",payload:{contributorId:contributor.id,muted:next}})
   });
   setMessage(result.message);await refreshDetail();
  }catch(reason){setError(reason instanceof Error?reason.message:"Could not change microphone state.");}
 }
 async function muteAll(){
  try{
   const result=await apiRequest<{applied:boolean;message:string}>("/v1/sessions/"+selectedId+"/production",{
    method:"POST",body:JSON.stringify({command:"set-audio-mix",payload:{muteAll:true}})
   });
   setMessage(result.message);await refreshDetail();
  }catch(reason){setError(reason instanceof Error?reason.message:"Could not mute participant microphones.");}
 }
 async function putMediaOnScreen(assetId:string|null,videoMuted=false){
  if(!selectedId)return;
  try{
   const result=await apiRequest<{applied:boolean;message:string}>("/v1/sessions/"+selectedId+"/production",{
    method:"POST",body:JSON.stringify({command:"set-media-source",payload:{assetId,videoMuted}})
   });
   setMessage(result.message);await refreshDetail();
  }catch(reason){setError(reason instanceof Error?reason.message:"Could not update the viewer screen.");}
 }
 async function toggleMediaAudio(){
  if(!selectedId||!detail?.session.on_air_asset_id)return;
  try{
   const result=await apiRequest<{applied:boolean;message:string}>("/v1/sessions/"+selectedId+"/production",{
    method:"POST",body:JSON.stringify({command:"set-media-source",payload:{assetId:detail.session.on_air_asset_id,videoMuted:!detail.session.on_air_audio_muted}})
   });
   setMessage(result.message);await refreshDetail();
  }catch(reason){setError(reason instanceof Error?reason.message:"Could not change media audio.");}
 }
 async function toggleLiveAudio(){
  if(!selectedId||!detail)return;
  try{
   const result=await apiRequest<{applied:boolean;message:string}>("/v1/sessions/"+selectedId+"/production",{
    method:"POST",body:JSON.stringify({command:"set-audio-mix",payload:{liveMuted:!detail.session.live_audio_muted}})
   });
   setMessage(result.message);await refreshDetail();
  }catch(reason){setError(reason instanceof Error?reason.message:"Could not change live programme audio.");}
 }
 async function deleteMedia(asset:Asset){
  if(!selectedId||!window.confirm("Permanently delete "+asset.file_name+" from GOZIE LIVE R2?"))return;
  try{
   const result=await apiRequest<{message:string}>("/v1/sessions/"+selectedId+"/assets/"+asset.id,{method:"DELETE"});
   setMessage(result.message);await refreshDetail();
  }catch(reason){setError(reason instanceof Error?reason.message:"Could not delete this media file.");}
 }
 async function deleteRecording(recording:Recording){
  if(!selectedId||!window.confirm("Permanently delete this programme recording and its mixed-audio file from GOZIE LIVE R2?"))return;
  try{
   const result=await apiRequest<{message:string}>("/v1/sessions/"+selectedId+"/recordings/"+recording.id,{method:"DELETE"});
   setMessage(result.message);await refreshDetail();
  }catch(reason){setError(reason instanceof Error?reason.message:"Could not delete this recording.");}
 }
 async function signOut(){
  if(!window.confirm("Sign out of GOZIE LIVE?"))return;
  setDrawerOpen(false);
  try{await onSignOut();}catch(reason){setError(reason instanceof Error?reason.message:"Could not sign out.");}
 }
 async function upload(event:React.ChangeEvent<HTMLInputElement>){
  const file=event.target.files?.[0];if(!file||!selectedId)return;
  const form=new FormData();form.append("file",file);
  setError("");setMessage("");
  try{await apiRequest("/v1/sessions/"+selectedId+"/assets",{method:"POST",body:form});setMessage("Media uploaded to your private Cloudflare R2 library.");await refreshDetail();}
  catch(reason){setError(reason instanceof Error?reason.message:"Upload failed.");}
  finally{event.target.value="";}
 }
 const isLive=detail?.session.status==="live";
 return <main className="studio-shell" data-theme={theme} style={{"--gozie-accent":accent} as React.CSSProperties}>
  <header className="topbar">
   <button type="button" className="menu-toggle" aria-label={drawerOpen?"Close navigation":"Open navigation"} aria-expanded={drawerOpen} onClick={()=>setDrawerOpen(value=>!value)}><Menu size={21}/></button>
   <div className="brand-lockup"><div className="brand-mark"><Radio/></div><div><b>GOZIE LIVE</b><small>Cloudflare broadcast studio</small></div></div>
   <div className="topbar-actions"><span className="user-email">{userEmail}</span></div>
  </header>
  <section className="studio-heading"><div><span className="eyebrow">CONTROL ROOM</span><h1>Broadcast studio</h1></div></section>
  {error&&<div className="inline-error">{error}</div>}{message&&<div className="inline-success">{message}</div>}
   {health&&health.realtimeKit!=="configured"&&<div className="setup-note" role="status">
    <b>Live broadcast setup is incomplete.</b> Host accounts and session scheduling work, but starting broadcasts, joining camera contributors and requesting recordings require the Cloudflare Worker secret <code>REALTIMEKIT_API_TOKEN</code>. Add a Cloudflare API token with the <b>Realtime Admin</b> permission to the <code>gozie-live</code> Worker secrets, then reload this page. Never put that token in the website or GitHub.
   </div>}
  <div className="studio-layout">
   {drawerOpen&&<button type="button" className="sidebar-backdrop" aria-label="Close navigation" onClick={()=>setDrawerOpen(false)}/>}
   <aside className={drawerOpen?"studio-sidebar open":"studio-sidebar"} aria-hidden={!drawerOpen}>
    <button type="button" className="new-session-cta" onClick={()=>{setActivePanel("studio");setShowNewSession(value=>!value);}}>
     <span className="new-session-plus"><Plus size={25}/></span>
     <span><b>New session</b><small>Start a fresh broadcast setup</small></span>
    </button>
    {showNewSession&&<form className="create-session-form new-session-form" onSubmit={createSession}>
     <div className="panel-heading"><h3>Start a new session</h3><button type="button" className="text-button" onClick={()=>setShowNewSession(false)}>Close</button></div>
     <label>Session title<input required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Sunday Live Service"/></label>
     <label>Schedule (optional)<input type="datetime-local" value={schedule} onChange={e=>setSchedule(e.target.value)}/></label>
     <button className="primary-button full-width" disabled={busy}>{busy?"Creating…":"Create session"}</button>
    </form>}
    <div className="panel-heading"><h3>Your sessions</h3><span>{sessions.length}</span></div>
    <div className="session-list">{sessions.map(session=><button key={session.id} className={selectedId===session.id?"session-item selected":"session-item"} onClick={()=>{setSelectedId(session.id);setActivePanel("studio");setShowNewSession(false);setDrawerOpen(false);}}><span className="session-status-dot"/><span><b>{session.title}</b><small>{session.status} · {new Date(session.scheduled_at||session.live_started_at||Date.now()).toLocaleString()}</small></span></button>)}</div>
    <button className="secondary-button full-width" onClick={()=>void refreshSessions()}><RefreshCw size={15}/> Refresh sessions</button>
    <div className="sidebar-nav">
     <button type="button" className={activePanel==="settings"?"sidebar-nav-button active":"sidebar-nav-button"} onClick={()=>{setActivePanel("settings");setShowNewSession(false);setDrawerOpen(false);}}>
      <Settings size={17}/> Settings
     </button>
     <button type="button" className="sidebar-nav-button signout-nav-button" onClick={()=>void signOut()}>
      <LogOut size={17}/> Sign out
     </button>
    </div>
   </aside>
   <section className="studio-main">
    {activePanel==="settings"?<div className="settings-page">
     <span className="eyebrow">ACCOUNT & PLATFORM</span>
     <h2>Settings</h2>
     <p className="settings-intro">Personalise the look and colours of GOZIE LIVE on this device.</p>
     <div className="settings-card">
      <span className="eyebrow">HOST ACCOUNT</span>
      <b>{userEmail}</b>
      <small>Your private host sign-in account.</small>
     </div>
     <div className="settings-card appearance-card">
      <span className="eyebrow">APPEARANCE</span>
      <div className="appearance-control">
       <div className="appearance-copy"><b>Theme</b><small>Choose the light or dark appearance for this device.</small></div>
       <div className="theme-options" role="group" aria-label="Theme">
        <button type="button" className={theme==="light"?"appearance-option active":"appearance-option"} aria-pressed={theme==="light"} onClick={()=>setTheme("light")}><Sun size={17}/> Light</button>
        <button type="button" className={theme==="dark"?"appearance-option active":"appearance-option"} aria-pressed={theme==="dark"} onClick={()=>setTheme("dark")}><Moon size={17}/> Dark</button>
       </div>
      </div>
      <div className="appearance-control accent-control">
       <div className="appearance-copy"><b>Accent colour</b><small>Choose the highlight colour used by buttons and active controls.</small></div>
       <div className="accent-options" role="group" aria-label="Accent colour">
        {[{name:"YouTube red",value:"#ff0033"},{name:"Google blue",value:"#1a73e8"},{name:"Green",value:"#188038"},{name:"Orange",value:"#d93025"}].map(option=>
         <button key={option.value} type="button" className={accent===option.value?"accent-swatch active":"accent-swatch"} style={{backgroundColor:option.value}} aria-label={option.name} aria-pressed={accent===option.value} title={option.name} onClick={()=>setAccent(option.value)}/>
        )}
        <label className="custom-accent"><span>Custom</span><input type="color" value={accent} aria-label="Custom accent colour" onChange={event=>setAccent(event.target.value)}/></label>
       </div>
      </div>
     </div>
    </div>:!detail?<div className="empty-state"><Radio size={34}/><h2>Select or create a session</h2><p>Your control room will appear here.</p></div>:<>
     <div className="session-overview"><div><span className="eyebrow">SELECTED SESSION</span><h2>{detail.session.title}</h2><p>Session status: <b>{detail.session.status}</b></p></div>
      <div className="overview-actions">
       <button className="secondary-button" onClick={()=>void getLinks()}><Share2 size={16}/> Share links</button>
       {!isLive&&detail.session.status!=="ended"?<button className="primary-button" onClick={()=>void start()} disabled={busy||(health!==null&&health.realtimeKit!=="configured")}><Play size={16}/> Start broadcast</button>:null}
       {isLive?<button className="danger-button" onClick={()=>void end()} disabled={busy}><Square size={15}/> End broadcast</button>:null}
       {detail.session.status==="ended"?<span className="status-pill">Broadcast ended</span>:null}
      </div>
     </div>
     {showShares&&shares&&<div className="share-grid">
      <div className="share-card"><div><b>Camera contributor link</b><small>Send this link only to camera operators.</small><input readOnly value={shares.contributorUrl}/><button className="text-button" onClick={()=>void copyLink(shares.contributorUrl)}><Copy size={14}/> Copy link</button></div><QRCodeSVG value={shares.contributorUrl} size={92}/></div>
      <div className="share-card"><div><b>Viewer link</b><small>Share this with your audience.</small><input readOnly value={shares.viewerUrl}/><button className="text-button" onClick={()=>void copyLink(shares.viewerUrl)}><Copy size={14}/> Copy link</button></div><QRCodeSVG value={shares.viewerUrl} size={92}/></div>
     </div>}
     <div className="metrics-row">
      <div className="metric-card"><Camera/><b>{detail.activeCameraSlots??activeCameraCount}/200</b><small>Active contributor slots</small></div>
      <div className="metric-card"><Users/><b>{detail.viewerCount}</b><small>Viewers connected</small></div>
      <div className="metric-card"><Video/><b>{activeCameraCount}</b><small>Camera participants</small></div>
     </div>
     <div className="section-heading"><div><h3>Camera and host control room</h3><p>RealtimeKit supports host spotlight/pin controls and paginated participant views.</p></div><span className="status-pill">{activeCameraCount} contributors admitted</span></div>
     {isLive&&hostToken?<RealtimeKitRoom key={selectedId} authToken={hostToken} role="host" cameraContributors={detail.contributors} onLeave={()=>setHostToken("")} onJoined={()=>void startRecording(true)}/>:
      isLive?<div className="empty-state compact"><Radio size={28}/><h3>Host controls connecting</h3><p>Use Rejoin host controls if this takes too long.</p><button className="secondary-button" onClick={()=>void apiRequest<{authToken:string}>("/v1/sessions/"+selectedId+"/owner-token",{method:"POST"}).then(r=>setHostToken(r.authToken)).catch(e=>setError(e.message))}>Rejoin host controls</button></div>:
      <div className="empty-state compact"><Camera size={28}/><h3>{detail.session.status==="ended"?"This broadcast has ended":"Start the broadcast to open the host room"}</h3><p>Once started, the host room will allow you to see admitted camera feeds, pin or spotlight participants and manage meeting permissions.</p></div>}
     <div className="programme-panel">
      <div><span className="eyebrow">FINAL PROGRAMME</span><h3>Audience livestream</h3><p>{detail.session.on_air_asset_id?"Uploaded media is currently shown to viewers.":"Viewers are watching the selected live camera feed."}</p></div>
      <div className="programme-audio-controls">
       <button type="button" className="secondary-button" onClick={()=>void toggleLiveAudio()} disabled={!detail.playbackUrl}><MicOff size={15}/>{detail.session.live_audio_muted?"Unmute live audio":"Mute live session"}</button>
       {detail.session.on_air_asset_id&&detail.assets.some(a=>a.id===detail.session.on_air_asset_id&&a.asset_kind!=="image")&&
        <button type="button" className="secondary-button" onClick={()=>void toggleMediaAudio()}><MicOff size={15}/>{detail.session.on_air_audio_muted?"Unmute media audio":"Mute media audio"}</button>}
       {detail.session.on_air_asset_id&&<button type="button" className="danger-button" onClick={()=>void putMediaOnScreen(null)}><Square size={14}/> Take media off screen</button>}
      </div>
      {detail.session.on_air_asset_id&&detail.assets.find(asset=>asset.id===detail.session.on_air_asset_id)?<StudioOnAirMedia asset={detail.assets.find(asset=>asset.id===detail.session.on_air_asset_id)!} sessionId={selectedId} audioMuted={Boolean(detail.session.on_air_audio_muted)}/>:detail.playbackUrl?<HlsPlayer src={detail.playbackUrl} title={detail.session.title} muted={Boolean(detail.session.live_audio_muted)}/>:<div className="offline-preview"><Radio size={28}/><b>Programme has not started</b><small>Start the broadcast to create the audience stream.</small></div>}
     </div>
     <div className="section-heading recording-heading"><div><h3>Programme recording</h3><p>Start a composite recording of the RealtimeKit meeting. The retention period is seven days after the session ends.</p></div>
      {isLive&&!liveRecording?<button className="primary-button" onClick={()=>void startRecording()} disabled={recordingBusy}><Radio size={15}/> Start recording</button>:null}
      {isLive&&liveRecording?<button className="danger-button" onClick={()=>void stopRecording()} disabled={recordingBusy}><Square size={15}/> Stop recording</button>:null}
     </div>
     <div className="asset-list">
      {detail.recordings.map(recording=><div className="asset-item recording-item" key={recording.id}><span>MP4</span><div><b>Programme recording</b><small>{recording.status} · {recording.provider_type==="r2"?"Saved in your R2 bucket":"Copying from RealtimeKit to your R2 bucket"} · expires {new Date(recording.expires_at).toLocaleDateString()}</small></div><div className="recording-downloads"><a className="secondary-button" href={"/v1/recordings/download?id="+encodeURIComponent(recording.id)}><Download size={14}/> Video</a>{Boolean(recording.audio_available)&&<a className="secondary-button" href={"/v1/recordings/download?id="+encodeURIComponent(recording.id)+"&format=audio"}><Download size={14}/> Mixed audio</a>}<button type="button" className="danger-button" disabled={recording.provider_type!=="r2"} onClick={()=>void deleteRecording(recording)}><Square size={14}/> Delete</button></div></div>)}
      {!detail.recordings.length&&<p className="muted">No recordings have been created for this session.</p>}
     </div>
     <div className="section-heading"><div><h3>Contributor roster</h3><p>Individual microphone mute is available from the host controls and this roster.</p></div><button className="secondary-button" onClick={()=>void muteAll()} disabled={!isLive||!detail.contributors.length}><MicOff size={15}/> Mute all</button></div>
     <div className="asset-list">
      {detail.contributors.map(contributor=><div className="asset-item" key={contributor.id}><span>{contributor.status==="disconnected"?"OFFLINE":"CAM"}</span><div><b>{contributor.display_name}</b><small>{contributor.status}{contributor.audio_muted?" · microphone muted":""}</small></div><button className="secondary-button" onClick={()=>void muteContributor(contributor)} disabled={!isLive||contributor.status==="disconnected"}>{contributor.audio_muted?<Mic size={14}/>:<MicOff size={14}/>} {contributor.audio_muted?"Unmute":"Mute"}</button></div>)}
      {!detail.contributors.length&&<p className="muted">No camera contributors have joined yet.</p>}
     </div>
     <div className="section-heading"><div><h3>Media library</h3><p>Upload private images, videos and audio to Cloudflare R2.</p></div><label className="secondary-button upload-button"><Upload size={15}/> Add media<input type="file" accept="image/*,video/*,audio/*" hidden onChange={upload}/></label></div>
     <div className="asset-list">
      {detail.assets.map(asset=>{
       const isOnAir=detail.session.on_air_asset_id===asset.id;
       return <div className="asset-item media-library-item" key={asset.id}><span>{asset.asset_kind.toUpperCase()}</span><div><b>{asset.file_name}</b><small>{asset.content_type}{isOnAir?" · ON SCREEN":""}</small></div><div className="media-item-actions">
        <button type="button" className={isOnAir?"secondary-button":"primary-button"} onClick={()=>void putMediaOnScreen(isOnAir?null:asset.id,false)}>{isOnAir?"Take off screen":"Put on screen"}</button>
        {isOnAir&&asset.asset_kind!=="image"&&<button type="button" className="secondary-button" onClick={()=>void toggleMediaAudio()}>{detail.session.on_air_audio_muted?"Unmute media":"Mute media"}</button>}
        <button type="button" className="danger-button" onClick={()=>void deleteMedia(asset)}><Square size={13}/> Delete</button>
       </div></div>;
      })}
      {!detail.assets.length&&<p className="muted">No uploaded media yet.</p>}
     </div>
     <div className="setup-note">Uploaded media is served from private R2 to viewers while it is on screen. This switches the viewer page between the live HLS feed and the selected media; it is not yet composited into the RealtimeKit meeting recording. Completed RealtimeKit recordings are copied into your R2 bucket so you can permanently delete your own stored video and audio files.</div>
    </>}
   </section>
  </div>
 </main>;
}
