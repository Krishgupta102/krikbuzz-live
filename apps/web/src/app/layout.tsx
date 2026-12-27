import './globals.css';
import { Providers } from './Providers';
import type { Metadata } from 'next';
export const metadata: Metadata = { title:'Krikbuzz Live', description:'Live cricket scores and match centre' };
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body><Providers>{children}</Providers></body></html>;
}
