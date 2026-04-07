interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: 'award' | 'zap' | 'target' | 'trending' | 'star' | 'crown';
  color: string;
  unlocked: boolean;
  progress?: number;
  target?: number;
}

class AchievementSystem {
  private achievements: Achievement[] = [
    {
      id: 'first_scan',
      title: 'First Steps',
      description: 'Complete your first scan',
      icon: 'star',
      color: 'text-blue-500',
      unlocked: false
    },
    {
      id: 'perfect_10',
      title: 'Perfect 10',
      description: 'Complete 10 scans without errors',
      icon: 'target',
      color: 'text-green-500',
      unlocked: false,
      progress: 0,
      target: 10
    },
    {
      id: 'speed_demon',
      title: 'Speed Demon',
      description: 'Scan 50 items in under 10 minutes',
      icon: 'zap',
      color: 'text-yellow-500',
      unlocked: false,
      progress: 0,
      target: 50
    },
    {
      id: 'century',
      title: 'Century',
      description: 'Complete 100 successful scans',
      icon: 'award',
      color: 'text-purple-500',
      unlocked: false,
      progress: 0,
      target: 100
    },
    {
      id: 'error_free',
      title: 'Error Free',
      description: 'Complete an entire session with no errors',
      icon: 'crown',
      color: 'text-orange-500',
      unlocked: false
    },
    {
      id: 'rising_star',
      title: 'Rising Star',
      description: 'Complete 5 boxes in one session',
      icon: 'trending',
      color: 'text-pink-500',
      unlocked: false,
      progress: 0,
      target: 5
    },
    {
      id: 'consistent',
      title: 'Consistent Performer',
      description: 'Maintain 95%+ accuracy over 50 scans',
      icon: 'target',
      color: 'text-teal-500',
      unlocked: false
    },
    {
      id: 'marathon',
      title: 'Marathon Runner',
      description: 'Scan for 2 hours continuously',
      icon: 'award',
      color: 'text-indigo-500',
      unlocked: false
    }
  ];

  private listeners: ((achievement: Achievement) => void)[] = [];
  private sessionStats = {
    totalScans: 0,
    successfulScans: 0,
    startTime: new Date(),
    consecutiveSuccess: 0,
    boxesCompleted: 0
  };

  onAchievementUnlocked(callback: (achievement: Achievement) => void) {
    this.listeners.push(callback);
  }

  private notifyListeners(achievement: Achievement) {
    this.listeners.forEach(listener => listener(achievement));
  }

  checkAchievements(scanSuccess: boolean, isBoxComplete?: boolean) {
    this.sessionStats.totalScans++;

    if (scanSuccess) {
      this.sessionStats.successfulScans++;
      this.sessionStats.consecutiveSuccess++;
    } else {
      this.sessionStats.consecutiveSuccess = 0;
    }

    if (isBoxComplete) {
      this.sessionStats.boxesCompleted++;
    }

    this.checkFirstScan();
    this.checkPerfect10();
    this.checkSpeedDemon();
    this.checkCentury();
    this.checkErrorFree();
    this.checkRisingStar();
    this.checkConsistent();
    this.checkMarathon();
  }

  private checkFirstScan() {
    const achievement = this.achievements.find(a => a.id === 'first_scan');
    if (achievement && !achievement.unlocked && this.sessionStats.successfulScans >= 1) {
      achievement.unlocked = true;
      this.notifyListeners(achievement);
    }
  }

  private checkPerfect10() {
    const achievement = this.achievements.find(a => a.id === 'perfect_10');
    if (achievement && !achievement.unlocked) {
      achievement.progress = this.sessionStats.consecutiveSuccess;
      if (this.sessionStats.consecutiveSuccess >= 10) {
        achievement.unlocked = true;
        this.notifyListeners(achievement);
      }
    }
  }

  private checkSpeedDemon() {
    const achievement = this.achievements.find(a => a.id === 'speed_demon');
    if (achievement && !achievement.unlocked) {
      const elapsedMinutes = (Date.now() - this.sessionStats.startTime.getTime()) / 60000;
      achievement.progress = this.sessionStats.successfulScans;

      if (this.sessionStats.successfulScans >= 50 && elapsedMinutes <= 10) {
        achievement.unlocked = true;
        this.notifyListeners(achievement);
      }
    }
  }

  private checkCentury() {
    const achievement = this.achievements.find(a => a.id === 'century');
    if (achievement && !achievement.unlocked) {
      achievement.progress = this.sessionStats.successfulScans;
      if (this.sessionStats.successfulScans >= 100) {
        achievement.unlocked = true;
        this.notifyListeners(achievement);
      }
    }
  }

  private checkErrorFree() {
    const achievement = this.achievements.find(a => a.id === 'error_free');
    if (achievement && !achievement.unlocked) {
      const accuracy = this.sessionStats.totalScans > 0
        ? this.sessionStats.successfulScans / this.sessionStats.totalScans
        : 0;

      if (accuracy === 1 && this.sessionStats.totalScans >= 20) {
        achievement.unlocked = true;
        this.notifyListeners(achievement);
      }
    }
  }

  private checkRisingStar() {
    const achievement = this.achievements.find(a => a.id === 'rising_star');
    if (achievement && !achievement.unlocked) {
      achievement.progress = this.sessionStats.boxesCompleted;
      if (this.sessionStats.boxesCompleted >= 5) {
        achievement.unlocked = true;
        this.notifyListeners(achievement);
      }
    }
  }

  private checkConsistent() {
    const achievement = this.achievements.find(a => a.id === 'consistent');
    if (achievement && !achievement.unlocked && this.sessionStats.totalScans >= 50) {
      const accuracy = this.sessionStats.successfulScans / this.sessionStats.totalScans;
      if (accuracy >= 0.95) {
        achievement.unlocked = true;
        this.notifyListeners(achievement);
      }
    }
  }

  private checkMarathon() {
    const achievement = this.achievements.find(a => a.id === 'marathon');
    if (achievement && !achievement.unlocked) {
      const elapsedHours = (Date.now() - this.sessionStats.startTime.getTime()) / 3600000;
      if (elapsedHours >= 2 && this.sessionStats.totalScans > 0) {
        achievement.unlocked = true;
        this.notifyListeners(achievement);
      }
    }
  }

  getAchievements(): Achievement[] {
    return [...this.achievements];
  }

  getUnlockedCount(): number {
    return this.achievements.filter(a => a.unlocked).length;
  }

  getTotalCount(): number {
    return this.achievements.length;
  }

  getProgress(): number {
    return Math.round((this.getUnlockedCount() / this.getTotalCount()) * 100);
  }

  resetSession() {
    this.sessionStats = {
      totalScans: 0,
      successfulScans: 0,
      startTime: new Date(),
      consecutiveSuccess: 0,
      boxesCompleted: 0
    };
  }
}

export const achievementSystem = new AchievementSystem();
