import {useEffect,useLayoutEffect} from "react"
import {useCloudAutoSync} from "../utils/cloud-sync-auto"
import {startImageOcr} from "../utils/image-ocr-runtime"
import {areaForPath} from "../utils/area-theme"
export default function ShellBrowserEffects({pathname}:{pathname:string}) {
  useCloudAutoSync()
  useEffect(()=>startImageOcr(),[])
  const area=areaForPath(pathname)
  useLayoutEffect(()=>{
    document.documentElement.dataset.area=area
    return ()=>{delete document.documentElement.dataset.area}
  },[area])
  useLayoutEffect(()=>{
    if(pathname!=="/timeline"&&pathname!=="/activity")return
    const root=document.documentElement
    root.dataset.dateSnap="true"
    return ()=>{delete root.dataset.dateSnap}
  },[pathname])
  return null
}
