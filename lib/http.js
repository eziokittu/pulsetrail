import {NextResponse} from 'next/server';
export function json(data,status=200) {return NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});}
export function sameOrigin(request) {
  const origin=request.headers.get('origin');
  if(!origin)return false;
  return origin===new URL(request.url).origin || origin===process.env.APP_URL?.replace(/\/$/,'');
}
export function failure(error,status=500) {return json({error},status);}
