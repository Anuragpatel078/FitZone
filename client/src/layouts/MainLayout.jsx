import { Outlet } from 'react-router-dom';

const MainLayout = () => {
  return (
    <div className="min-h-screen bg-background text-text">
      <Outlet />
    </div>
  );
};

export default MainLayout;