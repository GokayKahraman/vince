import { Outlet } from 'react-router-dom';

export function MainArea() {
  return (
    <main className="flex flex-1 flex-col overflow-hidden bg-background">
      <Outlet />
    </main>
  );
}
