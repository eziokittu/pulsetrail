import './globals.css';
export const metadata={title:'PulseTrail | Monthly performance check-ins',description:'A thoughtful workspace for continuous performance feedback.'};
export default function RootLayout({children}) {
  return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:"try{document.documentElement.dataset.theme=localStorage.getItem('pulsetrail-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch{}"}} /></head><body>{children}</body></html>;
}
