type FeedbackType = 'success' | 'error' | 'warning' | 'info';

interface FlashOptions {
  duration?: number;
  opacity?: number;
}

interface ConfettiParticle {
  x: number;
  y: number;
  color: string;
  size: number;
  velocityX: number;
  velocityY: number;
  gravity: number;
  rotation: number;
  rotationSpeed: number;
}

class VisualFeedbackService {
  private flashElement: HTMLDivElement | null = null;
  private overlayElement: HTMLDivElement | null = null;
  private confettiCanvas: HTMLCanvasElement | null = null;
  private confettiContext: CanvasRenderingContext2D | null = null;
  private confettiParticles: ConfettiParticle[] = [];
  private confettiAnimationFrame: number | null = null;

  constructor() {
    this.initializeFlashElement();
    this.initializeOverlayElement();
    this.initializeConfetti();
  }

  private initializeFlashElement() {
    this.flashElement = document.createElement('div');
    this.flashElement.id = 'feedback-flash';
    this.flashElement.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      pointer-events: none;
      z-index: 9999;
      opacity: 0;
      transition: opacity 0.1s ease-in-out;
    `;
    document.body.appendChild(this.flashElement);
  }

  private initializeOverlayElement() {
    this.overlayElement = document.createElement('div');
    this.overlayElement.id = 'feedback-overlay';
    this.overlayElement.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) scale(0);
      pointer-events: none;
      z-index: 10000;
      opacity: 0;
      transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
      padding: 2rem 3rem;
      border-radius: 1rem;
      font-size: 2rem;
      font-weight: bold;
      color: white;
      text-align: center;
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
    `;
    document.body.appendChild(this.overlayElement);
  }

  private initializeConfetti() {
    this.confettiCanvas = document.createElement('canvas');
    this.confettiCanvas.id = 'confetti-canvas';
    this.confettiCanvas.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 9998;
    `;
    this.confettiCanvas.width = window.innerWidth;
    this.confettiCanvas.height = window.innerHeight;
    this.confettiContext = this.confettiCanvas.getContext('2d');
    document.body.appendChild(this.confettiCanvas);

    window.addEventListener('resize', () => {
      if (this.confettiCanvas) {
        this.confettiCanvas.width = window.innerWidth;
        this.confettiCanvas.height = window.innerHeight;
      }
    });
  }

  flashScreen(type: FeedbackType, options: FlashOptions = {}) {
    if (!this.flashElement) return;

    const { duration = 300, opacity = 0.4 } = options;

    const colors = {
      success: 'rgb(34, 197, 94)',
      error: 'rgb(239, 68, 68)',
      warning: 'rgb(234, 179, 8)',
      info: 'rgb(59, 130, 246)'
    };

    this.flashElement.style.backgroundColor = colors[type];
    this.flashElement.style.opacity = opacity.toString();

    setTimeout(() => {
      if (this.flashElement) {
        this.flashElement.style.opacity = '0';
      }
    }, duration);
  }

  showOverlay(message: string, type: FeedbackType, duration: number = 2000) {
    if (!this.overlayElement) return;

    const colors = {
      success: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
      error: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
      warning: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
      info: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)'
    };

    this.overlayElement.style.background = colors[type];
    this.overlayElement.textContent = message;
    this.overlayElement.style.opacity = '1';
    this.overlayElement.style.transform = 'translate(-50%, -50%) scale(1)';

    setTimeout(() => {
      if (this.overlayElement) {
        this.overlayElement.style.opacity = '0';
        this.overlayElement.style.transform = 'translate(-50%, -50%) scale(0.8)';
      }
    }, duration);
  }

  shakeElement(element: HTMLElement) {
    element.style.animation = 'shake 0.5s cubic-bezier(.36,.07,.19,.97) both';

    const keyframes = `
      @keyframes shake {
        10%, 90% { transform: translate3d(-1px, 0, 0); }
        20%, 80% { transform: translate3d(2px, 0, 0); }
        30%, 50%, 70% { transform: translate3d(-4px, 0, 0); }
        40%, 60% { transform: translate3d(4px, 0, 0); }
      }
    `;

    if (!document.getElementById('shake-keyframes')) {
      const style = document.createElement('style');
      style.id = 'shake-keyframes';
      style.textContent = keyframes;
      document.head.appendChild(style);
    }

    setTimeout(() => {
      element.style.animation = '';
    }, 500);
  }

  createConfetti() {
    if (!this.confettiCanvas || !this.confettiContext) return;

    const colors = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899'];
    const particleCount = 150;

    this.confettiParticles = [];

    for (let i = 0; i < particleCount; i++) {
      this.confettiParticles.push({
        x: Math.random() * this.confettiCanvas.width,
        y: -10,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: Math.random() * 8 + 4,
        velocityX: (Math.random() - 0.5) * 6,
        velocityY: Math.random() * 3 + 2,
        gravity: 0.15,
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 10
      });
    }

    this.animateConfetti();
  }

  private animateConfetti() {
    if (!this.confettiContext || !this.confettiCanvas) return;

    this.confettiContext.clearRect(0, 0, this.confettiCanvas.width, this.confettiCanvas.height);

    let allParticlesOffScreen = true;

    this.confettiParticles.forEach(particle => {
      particle.velocityY += particle.gravity;
      particle.x += particle.velocityX;
      particle.y += particle.velocityY;
      particle.rotation += particle.rotationSpeed;

      if (particle.y < this.confettiCanvas!.height + 50) {
        allParticlesOffScreen = false;
      }

      this.confettiContext!.save();
      this.confettiContext!.translate(particle.x, particle.y);
      this.confettiContext!.rotate((particle.rotation * Math.PI) / 180);
      this.confettiContext!.fillStyle = particle.color;
      this.confettiContext!.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size);
      this.confettiContext!.restore();
    });

    if (!allParticlesOffScreen) {
      this.confettiAnimationFrame = requestAnimationFrame(() => this.animateConfetti());
    } else {
      this.confettiParticles = [];
    }
  }

  stopConfetti() {
    if (this.confettiAnimationFrame) {
      cancelAnimationFrame(this.confettiAnimationFrame);
      this.confettiAnimationFrame = null;
    }
    if (this.confettiContext && this.confettiCanvas) {
      this.confettiContext.clearRect(0, 0, this.confettiCanvas.width, this.confettiCanvas.height);
    }
    this.confettiParticles = [];
  }

  addRippleEffect(element: HTMLElement, event: MouseEvent) {
    const ripple = document.createElement('span');
    const rect = element.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const x = event.clientX - rect.left - size / 2;
    const y = event.clientY - rect.top - size / 2;

    ripple.style.cssText = `
      position: absolute;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.6);
      width: ${size}px;
      height: ${size}px;
      left: ${x}px;
      top: ${y}px;
      pointer-events: none;
      animation: ripple-animation 0.6s ease-out;
    `;

    const keyframes = `
      @keyframes ripple-animation {
        to {
          transform: scale(2);
          opacity: 0;
        }
      }
    `;

    if (!document.getElementById('ripple-keyframes')) {
      const style = document.createElement('style');
      style.id = 'ripple-keyframes';
      style.textContent = keyframes;
      document.head.appendChild(style);
    }

    element.style.position = 'relative';
    element.style.overflow = 'hidden';
    element.appendChild(ripple);

    setTimeout(() => {
      ripple.remove();
    }, 600);
  }

  flashBorder(type: FeedbackType) {
    const borderFlash = document.createElement('div');
    borderFlash.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      pointer-events: none;
      z-index: 9997;
      border: 8px solid;
      animation: border-flash 0.5s ease-in-out;
    `;

    const colors = {
      success: '#10b981',
      error: '#ef4444',
      warning: '#f59e0b',
      info: '#3b82f6'
    };

    borderFlash.style.borderColor = colors[type];

    const keyframes = `
      @keyframes border-flash {
        0%, 100% { opacity: 0; }
        50% { opacity: 1; }
      }
    `;

    if (!document.getElementById('border-flash-keyframes')) {
      const style = document.createElement('style');
      style.id = 'border-flash-keyframes';
      style.textContent = keyframes;
      document.head.appendChild(style);
    }

    document.body.appendChild(borderFlash);

    setTimeout(() => {
      borderFlash.remove();
    }, 500);
  }

  addPulsingGlow(element: HTMLElement, color: string) {
    element.style.boxShadow = `0 0 20px ${color}`;
    element.style.animation = 'pulse-glow 2s ease-in-out infinite';

    const keyframes = `
      @keyframes pulse-glow {
        0%, 100% { box-shadow: 0 0 20px ${color}; }
        50% { box-shadow: 0 0 40px ${color}, 0 0 60px ${color}; }
      }
    `;

    if (!document.getElementById('pulse-glow-keyframes')) {
      const style = document.createElement('style');
      style.id = 'pulse-glow-keyframes';
      style.textContent = keyframes;
      document.head.appendChild(style);
    }
  }

  removePulsingGlow(element: HTMLElement) {
    element.style.boxShadow = '';
    element.style.animation = '';
  }

  cleanup() {
    this.flashElement?.remove();
    this.overlayElement?.remove();
    this.confettiCanvas?.remove();
    this.stopConfetti();
  }
}

export const visualFeedbackService = new VisualFeedbackService();
