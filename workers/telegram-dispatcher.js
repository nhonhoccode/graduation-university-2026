import { flushFeedbackNotifications } from '../functions/_telegram.js'
export default{
  scheduled(event,env,context){context.waitUntil(flushFeedbackNotifications(env,{limit:10}))},
  fetch(){return new Response('Telegram dispatcher',{status:404})},
}
