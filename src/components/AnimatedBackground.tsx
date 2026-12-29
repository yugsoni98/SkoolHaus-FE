import { motion } from "motion/react";
import { BookOpen, Pencil, GraduationCap, Calculator, Globe, Users } from "lucide-react";

const FloatingElement = ({ 
  children, 
  delay = 0, 
  duration = 20, 
  className = "" 
}: { 
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  className?: string;
}) => {
  return (
    <motion.div
      className={`absolute ${className}`}
      initial={{ opacity: 0, scale: 0 }}
      animate={{ 
        opacity: [0, 1, 1, 0],
        scale: [0, 1, 1, 0],
        y: [-100, -150],
        x: [0, Math.random() * 100 - 50]
      }}
      transition={{
        duration: duration,
        delay: delay,
        repeat: Infinity,
        ease: "easeInOut"
      }}
    >
      {children}
    </motion.div>
  );
};

const FloatingHexagon = ({ delay, size, color, position }: {
  delay: number;
  size: string;
  color: string;
  position: { left: string; top: string };
}) => {
  return (
    <motion.div
      className={`absolute ${size} border-2 opacity-20`}
      style={{
        left: position.left,
        top: position.top,
        borderColor: color,
        clipPath: "polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)"
      }}
      initial={{ opacity: 0, scale: 0, rotate: 0 }}
      animate={{ 
        opacity: [0, 0.2, 0.1, 0],
        scale: [0, 1, 0.8, 0],
        rotate: 360,
        y: [0, -50, -100]
      }}
      transition={{
        duration: 20,
        delay: delay,
        repeat: Infinity,
        ease: "easeInOut"
      }}
    />
  );
};

const HexagonPattern = () => {
  const hexagons = [
    { delay: 0, size: "w-12 h-12", color: "#FFA726", position: { left: "10%", top: "80%" } },
    { delay: 2, size: "w-8 h-8", color: "#42A5F5", position: { left: "20%", top: "70%" } },
    { delay: 4, size: "w-16 h-16", color: "#66BB6A", position: { left: "80%", top: "90%" } },
    { delay: 6, size: "w-10 h-10", color: "#1A237E", position: { left: "70%", top: "60%" } },
    { delay: 8, size: "w-14 h-14", color: "#FFA726", position: { left: "30%", top: "85%" } },
    { delay: 10, size: "w-6 h-6", color: "#42A5F5", position: { left: "90%", top: "70%" } },
    { delay: 12, size: "w-12 h-12", color: "#66BB6A", position: { left: "15%", top: "90%" } },
    { delay: 14, size: "w-8 h-8", color: "#1A237E", position: { left: "60%", top: "85%" } },
  ];

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Static hexagon pattern */}
      <div className="absolute inset-0 opacity-5">
        {Array.from({ length: 15 }).map((_, i) => (
          <motion.div
            key={`static-${i}`}
            className="absolute w-12 h-12 border border-skoolhaus-orange"
            style={{
              left: `${(i % 5) * 20 + 10}%`,
              top: `${Math.floor(i / 5) * 25 + 15}%`,
              clipPath: "polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)"
            }}
            initial={{ opacity: 0, rotate: 0 }}
            animate={{ 
              opacity: [0, 0.05, 0],
              rotate: 360
            }}
            transition={{
              duration: 30,
              delay: i * 2,
              repeat: Infinity,
              ease: "linear"
            }}
          />
        ))}
      </div>

      {/* Floating hexagons */}
      {hexagons.map((hex, i) => (
        <FloatingHexagon
          key={`floating-${i}`}
          delay={hex.delay}
          size={hex.size}
          color={hex.color}
          position={hex.position}
        />
      ))}
    </div>
  );
};

export default function AnimatedBackground() {
  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none">
      {/* Gradient Background */}
      <div className="absolute inset-0 bg-gradient-to-br from-skoolhaus-light-blue via-white to-skoolhaus-light-green" />
      
      {/* Hexagon Pattern */}
      <HexagonPattern />
      
      {/* Floating Educational Icons */}
      <FloatingElement delay={0} duration={25} className="left-[10%] top-[20%]">
        <BookOpen className="w-8 h-8 text-skoolhaus-blue opacity-60" />
      </FloatingElement>
      
      <FloatingElement delay={3} duration={22} className="right-[15%] top-[30%]">
        <Pencil className="w-6 h-6 text-skoolhaus-orange opacity-50" />
      </FloatingElement>
      
      <FloatingElement delay={6} duration={28} className="left-[20%] top-[60%]">
        <GraduationCap className="w-10 h-10 text-skoolhaus-green opacity-40" />
      </FloatingElement>
      
      <FloatingElement delay={9} duration={20} className="right-[25%] top-[70%]">
        <Calculator className="w-7 h-7 text-skoolhaus-navy opacity-55" />
      </FloatingElement>
      
      <FloatingElement delay={12} duration={26} className="left-[70%] top-[15%]">
        <Globe className="w-9 h-9 text-skoolhaus-blue opacity-45" />
      </FloatingElement>
      
      <FloatingElement delay={15} duration={24} className="right-[60%] top-[80%]">
        <Users className="w-8 h-8 text-skoolhaus-green opacity-50" />
      </FloatingElement>
      
      <FloatingElement delay={18} duration={21} className="left-[40%] top-[40%]">
        <BookOpen className="w-6 h-6 text-skoolhaus-orange opacity-40" />
      </FloatingElement>
      
      <FloatingElement delay={21} duration={27} className="right-[80%] top-[50%]">
        <Pencil className="w-8 h-8 text-skoolhaus-navy opacity-35" />
      </FloatingElement>
      
      {/* Additional floating books and pencils */}
      {Array.from({ length: 6 }).map((_, i) => (
        <FloatingElement 
          key={`extra-${i}`}
          delay={i * 4} 
          duration={20 + (i % 5)} 
          className={`${i % 2 === 0 ? 'left' : 'right'}-[${10 + (i * 10)}%] top-[${20 + (i * 8)}%]`}
        >
          {i % 3 === 0 ? (
            <BookOpen className={`w-6 h-6 text-skoolhaus-${i % 2 === 0 ? 'blue' : 'orange'} opacity-40`} />
          ) : (
            <Pencil className={`w-5 h-5 text-skoolhaus-${i % 2 === 0 ? 'green' : 'navy'} opacity-35`} />
          )}
        </FloatingElement>
      ))}
    </div>
  );
}