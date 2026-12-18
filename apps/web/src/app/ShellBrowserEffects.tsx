import { useEffect } from "react"
import { useCloudAutoSync } from "../utils/cloud-sync-auto"
import { startImageOcr } from "../utils/image-ocr-runtime"
export default function ShellBrowserEffects(_props: { pathname: string }) {
  useCloudAutoSync()
  useEffect(() => startImageOcr(), [])
  return null
}
