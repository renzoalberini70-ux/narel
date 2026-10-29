import { AnnouncementBar } from './AnnouncementBar';
import { Navbar } from './Navbar';

/** Barra de anuncios + navbar fijas arriba en todo momento. */
export function Header() {
  return (
    <header className="sticky top-0 z-50">
      <AnnouncementBar />
      <Navbar />
    </header>
  );
}
