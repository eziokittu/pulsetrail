import {NextResponse} from 'next/server';
import {authClient} from '../../../lib/supabase.js';
export async function GET(request) {
  const base=process.env.APP_URL||new URL(request.url).origin;
  try {
    const auth=await authClient();
    const {data,error}=await auth.auth.signInWithOAuth({provider:'google',options:{redirectTo:base.replace(/\/$/,'')+'/auth/callback',skipBrowserRedirect:true}});
    if(error||!data.url)throw new Error('OAuth unavailable');
    return NextResponse.redirect(data.url);
  }catch{return NextResponse.redirect(new URL('/?auth=unavailable',base));}
}
