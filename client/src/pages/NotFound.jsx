import { Link } from 'react-router-dom';

const NotFound = () => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-4">
      <h1 className="text-6xl md:text-8xl font-bold text-primary mb-4">
        404
      </h1>
      <p className="text-xl text-gray-300 mb-6">
        Page Not Found
      </p>
      <Link
        to="/"
        className="px-6 py-3 bg-primary text-background font-semibold rounded-full hover:opacity-90 transition-opacity"
      >
        Go Home
      </Link>
    </div>
  );
};

export default NotFound;