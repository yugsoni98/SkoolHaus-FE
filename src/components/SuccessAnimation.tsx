import { motion } from "motion/react";
import { CheckCircle, BookOpen, Users, Calendar } from "lucide-react";

interface SuccessAnimationProps {
  title?: string;
  message?: string;
  onComplete?: () => void;
}

export default function SuccessAnimation({ 
  title = "Success!", 
  message = "Operation completed successfully",
  onComplete 
}: SuccessAnimationProps) {
  
  const floatingElements = [
    { icon: BookOpen, delay: 0.2, x: -20, y: -30 },
    { icon: Users, delay: 0.4, x: 30, y: -20 },
    { icon: Calendar, delay: 0.6, x: -15, y: 25 },
    { icon: CheckCircle, delay: 0.8, x: 25, y: 30 }
  ];

  return (
    <motion.div 
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="glassmorphism bg-white/95 backdrop-blur-xl rounded-3xl p-8 max-w-md mx-4 text-center relative overflow-hidden border border-white/30 shadow-2xl"
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.5, opacity: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 25 }}
        onAnimationComplete={() => {
          setTimeout(() => {
            onComplete?.();
          }, 3000);
        }}
      >
        {/* Animated background elements */}
        <div className="absolute inset-0 overflow-hidden">
          {floatingElements.map((element, index) => (
            <motion.div
              key={index}
              className="absolute"
              style={{
                left: `50%`,
                top: `50%`,
              }}
              initial={{ 
                x: 0, 
                y: 0, 
                opacity: 0, 
                scale: 0,
              }}
              animate={{ 
                x: element.x, 
                y: element.y, 
                opacity: 0.1, 
                scale: 1,
                rotate: [0, 360]
              }}
              transition={{ 
                delay: element.delay,
                duration: 2,
                rotate: {
                  duration: 4,
                  repeat: Infinity,
                  ease: "linear"
                }
              }}
            >
              <element.icon className="w-8 h-8 text-classhive-blue" />
            </motion.div>
          ))}
        </div>

        {/* Main content */}
        <div className="relative z-10">
          {/* Success icon with animated checkmark */}
          <motion.div
            className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-classhive-green to-classhive-blue rounded-full flex items-center justify-center relative"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ 
              delay: 0.2,
              type: "spring", 
              stiffness: 300, 
              damping: 20 
            }}
          >
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ 
                delay: 0.5,
                type: "spring", 
                stiffness: 400, 
                damping: 15 
              }}
            >
              <CheckCircle className="w-10 h-10 text-white" />
            </motion.div>

            {/* Ripple effect */}
            <motion.div
              className="absolute inset-0 rounded-full border-4 border-classhive-green"
              initial={{ scale: 1, opacity: 1 }}
              animate={{ 
                scale: [1, 1.5, 2], 
                opacity: [1, 0.5, 0] 
              }}
              transition={{ 
                delay: 0.8,
                duration: 1.5,
                repeat: 2,
                ease: "easeOut"
              }}
            />
          </motion.div>

          {/* Text content */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.6 }}
          >
            <h2 className="text-2xl font-semibold text-gray-900 mb-3">
              {title}
            </h2>
            <p className="text-gray-600 mb-6">
              {message}
            </p>
          </motion.div>

          {/* ClassHive logo animation */}
          <motion.div
            className="w-12 h-12 mx-auto bg-gradient-to-br from-classhive-orange to-classhive-blue rounded-2xl flex items-center justify-center"
            initial={{ scale: 0, rotate: -90 }}
            animate={{ 
              scale: 1, 
              rotate: 0,
            }}
            transition={{ 
              delay: 1,
              type: "spring", 
              stiffness: 300, 
              damping: 20 
            }}
          >
            <motion.div
              animate={{ 
                scale: [1, 1.1, 1],
              }}
              transition={{ 
                delay: 1.5,
                duration: 2,
                repeat: Infinity,
                ease: "easeInOut"
              }}
            >
              📚
            </motion.div>
          </motion.div>

          {/* Auto-close indicator */}
          <motion.div
            className="mt-4 text-sm text-gray-400"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 2 }}
          >
            Redirecting in a moment...
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  );
}