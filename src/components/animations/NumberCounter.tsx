'use client';

import React, { useEffect, useRef } from 'react';
import { motion, useMotionValue, useTransform, animate, useInView } from 'framer-motion';
import { cn } from '@/lib/utils';

interface NumberCounterProps {
  value: number;
  suffix?: string;
  prefix?: string;
  duration?: number;
  className?: string;
}

export const NumberCounter = ({
  value,
  suffix = '',
  prefix = '',
  duration = 2,
  className,
}: NumberCounterProps) => {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-10% 0px' });
  const motionValue = useMotionValue(0);

  useEffect(() => {
    if (isInView) {
      const controls = animate(motionValue, value, {
        duration,
        ease: 'easeOut',
      });
      return controls.stop;
    }
  }, [isInView, value, duration, motionValue]);

  const rounded = useTransform(motionValue, (latest) => Math.round(latest));
  const formatted = useTransform(rounded, (latest) => 
    `${prefix}${new Intl.NumberFormat('en-IN').format(latest)}${suffix}`
  );

  return (
    <motion.span ref={ref} className={cn('', className)}>
      {formatted}
    </motion.span>
  );
};
