import { site } from '../content/story.js'

// The supplied recording pauses at 15.3–15.9s before the invitation to applaud.
// Times are relative to the audio start, not the iframe's loading time.
export function ceremonyTimeline(duration=site.ceremony.voiceDuration){
  const voiceDuration=Number.isFinite(duration)&&duration>0?duration:site.ceremony.voiceDuration
  const awardAt=Math.max(13.5,Math.min(site.ceremony.voiceAwardAt,voiceDuration-.5))
  return {walk:.65,stairs:5.7,onStage:8.1,atPresenter:10.8,presenter:11.4,handoff:awardAt-1.7,award:awardAt,end:Math.max(voiceDuration+.35,awardAt+4.2)}
}
