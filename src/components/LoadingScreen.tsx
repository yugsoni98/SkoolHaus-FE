import { motion } from "motion/react";
import logoImage from 'figma:asset/8846fe07339637756c6807ce3f8a4a3c9f7dbf3e.png';

export default function LoadingScreen() {
  return (
    <div className="fixed inset-0 bg-white flex items-center justify-center z-50">
      <div className="flex flex-col items-center space-y-6">
        {/* Logo with continuous bubbling animation */}
        <motion.div
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ 
            type: "spring", 
            stiffness: 260, 
            damping: 20,
            duration: 0.8
          }}
          className="relative"
        >
          <motion.img 
            src={logoImage} 
            alt="ClassHive Logo" 
            className="h-20 w-auto animate-logo-bubble-pop animate-logo-gentle-glow"
            style={{ background: 'transparent' }}
          />
          
          {/* Rotating ring around logo */}
          <motion.div
            className="absolute inset-0 rounded-full border-3 border-transparent border-t-classhive-blue"
            style={{
              width: '120px',
              height: '120px',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)'
            }}
            animate={{ rotate: 360 }}
            transition={{
              duration: 2,
              repeat: Infinity,
              ease: "linear"
            }}
          />
          
          {/* Dots animation */}
          <div className="absolute inset-0 flex items-center justify-center">
            {Array.from({ length: 8 }).map((_, i) => (
              <motion.div
                key={i}
                className="absolute w-2 h-2 bg-classhive-blue rounded-full"
                style={{
                  left: '50%',
                  top: '50%',
                  transformOrigin: '0 60px'
                }}
                animate={{
                  rotate: 360,
                  scale: [1, 1.5, 1],
                  opacity: [0.3, 1, 0.3]
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  delay: i * 0.25,
                  ease: "easeInOut"
                }}
                initial={{
                  rotate: i * 45,
                  x: '-50%',
                  y: '-50%'
                }}
              />
            ))}
          </div>
        </motion.div>

        {/* Loading text */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.6 }}
          className="text-center"
        >
          <h3 className="text-classhive-navy mb-2">Loading ClassHive</h3>
          <p className="text-classhive-dark-gray">Preparing your educational dashboard...</p>
        </motion.div>

        {/* Progress indicator */}
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: 0.8, duration: 2, ease: "easeInOut" }}
          className="w-32 h-1 bg-classhive-gray rounded-full overflow-hidden"
        >
          <motion.div
            className="h-full bg-gradient-to-r from-classhive-blue to-classhive-green rounded-full"
            initial={{ x: "-100%" }}
            animate={{ x: "100%" }}
            transition={{
              duration: 1.5,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          />
        </motion.div>
      </div>
    </div>
  );
}