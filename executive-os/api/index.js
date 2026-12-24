process.env.TZ=process.env.APP_TZ||'Asia/Dubai';
const {handle}=await import('../server/app.js');
export const GET=r=>handle(r), POST=r=>handle(r);
