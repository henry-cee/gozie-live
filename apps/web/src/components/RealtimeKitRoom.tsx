import {useEffect,useRef,useState} from "react";
import {Radio,LogOut,SwitchCamera} from "lucide-react";
import {useRealtimeKitClient,RealtimeKitProvider,useRealtimeKitMeeting} from "@cloudflare/realtimekit-react";
import {RtkMeeting} from "@cloudflare/realtimekit-react-ui";

type Role="host"|"camera";
function MeetingSurface(){
 const {meeting}=useRealtimeKitMeeting();
 return <RtkMeeting mode="fill" meeting={meeting} showSetupScreen={true}/>;
}
export default function RealtimeKitRoom({authToken,role,onLeave,onJoined}:{authToken:string;role:Role;onLeave:()=>void;onJoined?:()=>void}){
 const [meeting,initMeeting]=useRealtimeKitClient();
 const onJoinedRef=useRef(onJoined);
 useEffect(()=>{onJoinedRef.current=onJoined;},[onJoined]);
 const [error,setError]=useState("");
 const [leaving,setLeaving]=useState(false);
 const [joined,setJoined]=useState(false);
 const [switchingCamera,setSwitchingCamera]=useState(false);
 const [cameraNotice,setCameraNotice]=useState("");
 const [cameraError,setCameraError]=useState("");
 useEffect(()=>{
  let active=true;
  void Promise.resolve(initMeeting({
   authToken,
   defaults:{audio:role==="camera",video:role==="camera"}
  })).catch((reason:unknown)=>{
   if(active)setError(reason instanceof Error?reason.message:"Could not initialize the RealtimeKit meeting.");
  });
  return()=>{active=false;};
 },[authToken,role,initMeeting]);
 useEffect(()=>{
  if(!meeting)return;
  let notified=false;
  const handleRoomJoined=()=>{
   setJoined(true);
   if(notified)return;
   notified=true;
   onJoinedRef.current?.();
  };
  meeting.self.on("roomJoined",handleRoomJoined);
  if(meeting.self.roomJoined||meeting.self.roomState==="joined")handleRoomJoined();
  return()=>{
   meeting.self.off("roomJoined",handleRoomJoined);
  };
 },[meeting]);
 useEffect(()=>()=>{if(meeting)void meeting.leave().catch(()=>{});},[meeting]);
 async function switchCamera(){
  if(!meeting||switchingCamera)return;
  setSwitchingCamera(true);setCameraError("");setCameraNotice("");
  try{
   const devices=await meeting.self.getVideoDevices();
   if(!devices||devices.length===0){
    setCameraNotice("No camera devices were found. Check camera permission and try again.");
    return;
   }
   if(devices.length===1){
    setCameraNotice("Only one camera is available on this device.");
    return;
   }
   const current=meeting.self.getCurrentDevices();
   const currentVideo=current?.video;
   const currentIndex=currentVideo?devices.findIndex(device=>device.deviceId===currentVideo.deviceId):-1;
   const nextIndex=currentIndex<0?0:(currentIndex+1)%devices.length;
   const nextDevice=devices[nextIndex];
   await meeting.self.setDevice(nextDevice);
   setCameraNotice("Camera switched to "+(nextDevice.label||("camera "+(nextIndex+1)))+".");
  }catch(reason){
   setCameraError(reason instanceof Error?reason.message:"Could not switch camera. Check camera permissions and try again.");
  }finally{setSwitchingCamera(false);}
 }
 async function leave(){
  if(leaving)return;
  setLeaving(true);
  try{await meeting?.leave();}
  catch(reason){setError(reason instanceof Error?reason.message:"Could not leave the meeting cleanly.");}
  finally{onLeave();setLeaving(false);}
 }
 return <section className={"rtk-room rtk-room-"+role}>
  <header className="rtk-room-header">
   <div><span className="eyebrow">{role==="host"?"HOST CONTROL ROOM":"CAMERA CONTRIBUTOR"}</span><h3>{role==="host"?"Live production meeting":"Your camera connection"}</h3></div>
   <div className="rtk-room-actions">
    {joined&&<button type="button" className="secondary-button camera-switch-button" onClick={()=>void switchCamera()} disabled={switchingCamera}><SwitchCamera size={16}/>{switchingCamera?"Switching…":"Switch camera"}</button>}
    <button type="button" className="danger-button" onClick={()=>void leave()} disabled={leaving}><LogOut size={15}/>{leaving?"Leaving…":"Leave meeting"}</button>
   </div>
  </header>
  {error&&<div className="inline-error">{error}</div>}
  {cameraNotice&&<div className="inline-success camera-switch-message">{cameraNotice}</div>}
  {cameraError&&<div className="inline-error camera-switch-message">{cameraError}</div>}
  {!meeting?<div className="rtk-room-loading"><Radio size={23}/><span>Connecting to Cloudflare RealtimeKit…</span></div>:
   <RealtimeKitProvider value={meeting}><div className="rtk-meeting-frame"><MeetingSurface/></div></RealtimeKitProvider>}
 </section>;
}
