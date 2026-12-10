import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { MotionConfig, motion } from 'framer-motion';

const Home = () => {
  const heroRef = useRef(null);

  useEffect(() => {
    gsap.set(heroRef.current, { opacity: 1 });
  }, []);

  return (
    <MotionConfig
      initial={false}
      reducedMotion="user"
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}
    >
      <section className="flex-1 flex items-center justify-center">
        <motion.div
          ref={heroRef}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className="text-center space-y-6"
        >
          <h1 className="text-4xl md:text-5xl font-bold text-primary">
            Welcome to FITZONE
          </h1>
          <p className="text-lg text-gray-300 max-w-md mx-auto">
            Premium 3D gym membership and management platform
          </p>
        </motion.div>
      </section>
    </MotionConfig>
  );
};

export default Home;