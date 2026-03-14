/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Star, Heart, Trophy, RefreshCcw, Play, CheckCircle2, XCircle, BookOpen, Gamepad2, Volume2, VolumeX } from 'lucide-react';

const withBase = (path: string) => `${import.meta.env.BASE_URL}${path}`;

// Teenieping Images
const TEENIEPING_CLAP = withBase("teeniping_clap.png");
const TEENIEPING_CRY = withBase("teeniping_cry.png");

// Sound Effects
const SOUND_CORRECT = withBase("correct.wav");
const SOUND_WRONG = withBase("wrong.wav");
const SOUND_BGM = withBase("counting-song.wav");

type GameState = 'MODE_SELECT' | 'DAN_SELECT' | 'PLAYING' | 'RESULT';
type GameMode = 'LEARNING' | 'GAME';
type TeenieState = 'IDLE' | 'HAPPY' | 'SAD';

interface Problem {
  id: number;
  dan: number;
  num: number;
  answer: number;
  options: number[];
}

export default function MultiplicationGame() {
  const [gameState, setGameState] = useState<GameState>('MODE_SELECT');
  const [gameMode, setGameMode] = useState<GameMode>('GAME');
  const [selectedDan, setSelectedDan] = useState<number | 'ALL'>(2);
  const [currentProblem, setCurrentProblem] = useState<Problem | null>(null);
  const [learningIndex, setLearningIndex] = useState(1);
  const [score, setScore] = useState(0);
  const [teenieState, setTeenieState] = useState<TeenieState>('IDLE');
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [isMusicOn, setIsMusicOn] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const bgmRef = React.useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const getBgmSrc = () => {
      if (gameMode === 'LEARNING' && typeof selectedDan === 'number') {
        return withBase(`${selectedDan}dan.wav`);
      }
      return SOUND_BGM;
    };

    const currentSrc = getBgmSrc();

    if (!bgmRef.current) {
      bgmRef.current = new Audio(currentSrc);
      bgmRef.current.loop = true;
    } else {
      const audio = bgmRef.current;
      // Check if src needs to change
      const absoluteSrc = new URL(currentSrc, window.location.origin).href;
      if (audio.src !== absoluteSrc) {
        audio.pause();
        audio.src = currentSrc;
        audio.load();
        if (isMusicOn) {
          audio.play().catch(err => console.error("BGM play failed:", err));
        }
      }
    }

    if (bgmRef.current) {
      bgmRef.current.playbackRate = playbackRate;
    }

    if (isMusicOn) {
      bgmRef.current.play().catch(err => console.error("BGM play failed:", err));
    } else {
      bgmRef.current.pause();
    }

    return () => {
      if (bgmRef.current) {
        bgmRef.current.pause();
      }
    };
  }, [isMusicOn, gameMode, selectedDan, playbackRate]);

  const generateProblem = useCallback((overrideDan?: number | 'ALL', overrideIndex?: number) => {
    const dan = overrideDan !== undefined ? (overrideDan === 'ALL' ? Math.floor(Math.random() * 8) + 2 : overrideDan) : (selectedDan === 'ALL' ? Math.floor(Math.random() * 8) + 2 : selectedDan);
    
    let num: number;
    if (gameMode === 'LEARNING') {
      num = overrideIndex !== undefined ? overrideIndex : learningIndex;
    } else {
      num = Math.floor(Math.random() * 9) + 1;
    }
    
    const answer = dan * num;
    
    // Generate 3 wrong options
    const wrongOptions = new Set<number>();
    while (wrongOptions.size < 3) {
      const wrong = (Math.floor(Math.random() * 8) + 2) * (Math.floor(Math.random() * 9) + 1);
      if (wrong !== answer) wrongOptions.add(wrong);
    }
    
    const options = [...Array.from(wrongOptions), answer].sort(() => Math.random() - 0.5);
    
    return {
      id: Date.now(),
      dan,
      num,
      answer,
      options
    };
  }, [selectedDan, gameMode, learningIndex]);

  const selectMode = (mode: GameMode) => {
    setGameMode(mode);
    setGameState('DAN_SELECT');
  };

  const startGame = (dan: number | 'ALL') => {
    setSelectedDan(dan);
    setScore(0);
    setCombo(0);
    setTimeLeft(60);
    setLearningIndex(1);
    setGameState('PLAYING');
    
    // For learning mode, we always start with index 1
    const firstProblem = generateProblem(dan, 1);
    setCurrentProblem(firstProblem);
    setTeenieState('IDLE');
  };

  const playSound = (src: string) => {
    const audio = new Audio(src);
    audio.play().catch(err => console.error("Audio play failed:", err));
  };

  const handleAnswer = (choice: number) => {
    if (!currentProblem) return;

    if (choice === currentProblem.answer) {
      playSound(SOUND_CORRECT);
      setScore(s => s + 10 + combo);
      setCombo(c => c + 1);
      setTeenieState('HAPPY');
      
      if (gameMode === 'LEARNING') {
        if (learningIndex >= 9) {
          // Finished the dan!
          setTimeout(() => {
            setGameState('RESULT');
            setTeenieState('IDLE');
          }, 1500);
        } else {
          const nextIndex = learningIndex + 1;
          setLearningIndex(nextIndex);
          setTimeout(() => {
            setTeenieState('IDLE');
            setCurrentProblem(generateProblem(selectedDan, nextIndex));
          }, 1000);
        }
      } else {
        setTimeout(() => {
          setTeenieState('IDLE');
          setCurrentProblem(generateProblem());
        }, 1000);
      }
    } else {
      playSound(SOUND_WRONG);
      setCombo(0);
      setTeenieState('SAD');
      setTimeout(() => setTeenieState('IDLE'), 1500);
      // In learning mode, keep the same problem so they can learn
      if (gameMode === 'GAME') {
        setCurrentProblem(generateProblem());
      }
    }
  };

  useEffect(() => {
    if (gameState === 'PLAYING' && gameMode === 'GAME' && timeLeft > 0) {
      const timer = setInterval(() => {
        setTimeLeft(t => t - 1);
      }, 1000);
      return () => clearInterval(timer);
    } else if (timeLeft === 0 && gameState === 'PLAYING' && gameMode === 'GAME') {
      setGameState('RESULT');
    }
  }, [gameState, timeLeft, gameMode]);

  return (
    <div className="min-h-screen bg-pink-50 font-sans text-slate-800 overflow-hidden relative">
      {/* Background Decorations */}
      <div className="absolute top-10 left-10 opacity-20"><Star size={48} className="text-pink-400 animate-pulse" /></div>
      <div className="absolute bottom-10 right-10 opacity-20"><Heart size={48} className="text-pink-400 animate-bounce" /></div>
      <div className="absolute top-1/2 left-1/4 opacity-10"><Star size={32} className="text-purple-400" /></div>

      <div className="max-w-md mx-auto h-screen flex flex-col p-6 relative z-10">
        
        {/* Header */}
        <header className="flex justify-between items-center mb-8">
          <div className="flex gap-2 items-center">
            {(gameState === 'PLAYING' || gameState === 'DAN_SELECT') && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setGameState(gameState === 'PLAYING' ? 'DAN_SELECT' : 'MODE_SELECT')}
                className="bg-white/80 backdrop-blur px-4 py-2 rounded-full shadow-sm border border-pink-100 text-pink-500 font-bold text-sm hover:bg-pink-50 transition-colors"
              >
                그만두기
              </motion.button>
            )}
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setIsMusicOn(!isMusicOn)}
              className={`p-2 rounded-full shadow-sm border border-pink-100 transition-colors ${isMusicOn ? 'bg-pink-500 text-white' : 'bg-white/80 text-pink-500'}`}
              title={isMusicOn ? "음악 끄기" : "음악 켜기"}
            >
              {isMusicOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
            </motion.button>

            {isMusicOn && gameMode === 'LEARNING' && (
              <div className="flex bg-white/80 backdrop-blur rounded-full shadow-sm border border-pink-100 overflow-hidden">
                {[0.5, 0.7, 1.0].map(rate => (
                  <button
                    key={rate}
                    onClick={() => setPlaybackRate(rate)}
                    className={`px-2 py-1 text-xs font-bold transition-colors ${playbackRate === rate ? 'bg-pink-500 text-white' : 'text-pink-500 hover:bg-pink-50'}`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            )}
            <div className="bg-white/80 backdrop-blur px-4 py-2 rounded-full shadow-sm border border-pink-100">
              <span className="text-pink-500 font-bold text-lg">Score: {score}</span>
            </div>
          </div>
          {gameState === 'PLAYING' && gameMode === 'GAME' && (
            <div className="bg-white/80 backdrop-blur px-4 py-2 rounded-full shadow-sm border border-pink-100">
              <span className="text-slate-600 font-mono font-bold">{timeLeft}s</span>
            </div>
          )}
          {gameState === 'PLAYING' && gameMode === 'LEARNING' && (
            <div className="bg-white/80 backdrop-blur px-4 py-2 rounded-full shadow-sm border border-pink-100">
              <span className="text-pink-400 font-bold">{learningIndex} / 9</span>
            </div>
          )}
        </header>

        {/* Main Game Area */}
        <main className="flex-1 flex flex-col items-center justify-center relative">
          
          <AnimatePresence mode="wait">
            {gameState === 'MODE_SELECT' && (
              <motion.div 
                key="mode"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="text-center w-full space-y-6"
              >
                <h1 className="text-4xl font-black text-pink-600 mb-8 drop-shadow-sm">티니핑 구구단</h1>
                
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => selectMode('LEARNING')}
                  className="w-full bg-white border-4 border-pink-200 p-8 rounded-3xl shadow-lg flex items-center gap-6 group hover:border-pink-400 transition-all"
                >
                  <div className="bg-pink-100 p-4 rounded-2xl group-hover:bg-pink-200 transition-colors">
                    <BookOpen size={40} className="text-pink-500" />
                  </div>
                  <div className="text-left">
                    <div className="text-2xl font-black text-pink-600">학습 모드</div>
                    <div className="text-slate-500 text-sm">순서대로 차근차근 배워요</div>
                  </div>
                </motion.button>

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => selectMode('GAME')}
                  className="w-full bg-white border-4 border-purple-200 p-8 rounded-3xl shadow-lg flex items-center gap-6 group hover:border-purple-400 transition-all"
                >
                  <div className="bg-purple-100 p-4 rounded-2xl group-hover:bg-purple-200 transition-colors">
                    <Gamepad2 size={40} className="text-purple-500" />
                  </div>
                  <div className="text-left">
                    <div className="text-2xl font-black text-purple-600">게임 모드</div>
                    <div className="text-slate-500 text-sm">랜덤 문제로 실력을 뽐내요</div>
                  </div>
                </motion.button>
              </motion.div>
            )}

            {gameState === 'DAN_SELECT' && (
              <motion.div 
                key="dan"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.1 }}
                className="text-center w-full"
              >
                <h2 className="text-2xl font-black text-pink-600 mb-6">
                  {gameMode === 'LEARNING' ? '📖 학습할 단을 골라요' : '🎮 도전할 단을 골라요'}
                </h2>
                
                <div className="grid grid-cols-3 gap-4 mb-8">
                  {[2, 3, 4, 5, 6, 7, 8, 9].map(dan => (
                    <motion.button
                      key={dan}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => startGame(dan)}
                      className="bg-white border-2 border-pink-200 hover:border-pink-400 p-4 rounded-2xl shadow-sm text-2xl font-bold text-pink-500 transition-colors"
                    >
                      {dan}단
                    </motion.button>
                  ))}
                  {gameMode === 'GAME' && (
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => startGame('ALL')}
                      className="bg-pink-500 border-2 border-pink-600 p-4 rounded-2xl shadow-md text-xl font-bold text-white col-span-1"
                    >
                      랜덤
                    </motion.button>
                  )}
                </div>
              </motion.div>
            )}

            {gameState === 'PLAYING' && currentProblem && (
              <motion.div 
                key="playing"
                className="w-full flex flex-col items-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                {/* Falling Problem */}
                <motion.div
                  key={currentProblem.id}
                  initial={{ y: -200, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ type: 'spring', damping: 15 }}
                  className="bg-white p-8 rounded-3xl shadow-xl border-4 border-pink-300 mb-12 relative"
                >
                  <div className="text-6xl font-black text-pink-600 flex items-center gap-4">
                    <span>{currentProblem.dan}</span>
                    <span className="text-3xl text-pink-300">×</span>
                    <span>{currentProblem.num}</span>
                    <span className="text-3xl text-pink-300">=</span>
                    <span className="text-pink-200">?</span>
                  </div>
                  
                  {/* Combo Badge */}
                  {combo > 1 && (
                    <motion.div 
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="absolute -top-4 -right-4 bg-yellow-400 text-white px-3 py-1 rounded-full text-sm font-bold shadow-md"
                    >
                      {combo} COMBO!
                    </motion.div>
                  )}
                </motion.div>

                {/* Options Grid */}
                <div className="grid grid-cols-2 gap-4 w-full max-w-xs">
                  {currentProblem.options.map((option, idx) => (
                    <motion.button
                      key={idx}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => handleAnswer(option)}
                      className="bg-white border-2 border-purple-100 hover:border-purple-400 p-6 rounded-2xl shadow-md text-3xl font-black text-purple-600 transition-all"
                    >
                      {option}
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            )}

            {gameState === 'RESULT' && (
              <motion.div 
                key="result"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center bg-white p-8 rounded-3xl shadow-2xl border-4 border-pink-200 w-full"
              >
                <Trophy size={64} className="text-yellow-400 mx-auto mb-4" />
                <h2 className="text-3xl font-black text-pink-600 mb-2">
                  {gameMode === 'LEARNING' ? '학습 완료!' : '참 잘했어요!'}
                </h2>
                <div className="text-5xl font-black text-slate-800 mb-8">{score}점</div>
                
                <button
                  onClick={() => setGameState('MODE_SELECT')}
                  className="flex items-center justify-center gap-2 w-full bg-pink-500 text-white py-4 rounded-2xl font-bold text-xl shadow-lg hover:bg-pink-600 transition-colors"
                >
                  <RefreshCcw size={24} />
                  처음으로
                </button>
              </motion.div>
            )}
          </AnimatePresence>

        </main>

        {/* Teenieping Character Feedback Area */}
        <div className="h-48 flex items-center justify-center relative mt-4">
          <AnimatePresence mode="wait">
            {teenieState === 'HAPPY' && (
              <motion.div
                key="happy"
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.5, opacity: 0 }}
                className="absolute flex flex-col items-center"
              >
                <div className="bg-white px-4 py-2 rounded-2xl shadow-sm mb-2 text-pink-500 font-bold border border-pink-100">
                  정답이야! 짝짝짝!
                </div>
                <div className="relative">
                  <motion.div 
                    animate={{ y: [0, -10, 0] }} 
                    transition={{ repeat: Infinity, duration: 0.5 }}
                  >
                    <img 
                      src={TEENIEPING_CLAP} 
                      alt="Happy Teenieping" 
                      className="w-32 h-32 object-contain rounded-full border-4 border-pink-400 bg-white"
                      referrerPolicy="no-referrer"
                    />
                  </motion.div>
                  <motion.div 
                    animate={{ scale: [1, 1.5, 1], opacity: [0, 1, 0] }}
                    transition={{ repeat: Infinity, duration: 1 }}
                    className="absolute -top-4 -right-4 text-yellow-400"
                  >
                    <Star fill="currentColor" />
                  </motion.div>
                </div>
              </motion.div>
            )}

            {teenieState === 'SAD' && (
              <motion.div
                key="sad"
                initial={{ x: -10, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: 10, opacity: 0 }}
                className="absolute flex flex-col items-center"
              >
                <div className="bg-white px-4 py-2 rounded-2xl shadow-sm mb-2 text-blue-500 font-bold border border-blue-100">
                  아쉬워요... 훌쩍
                </div>
                <motion.div 
                  animate={{ x: [-2, 2, -2] }} 
                  transition={{ repeat: Infinity, duration: 0.1 }}
                >
                  <img 
                    src={TEENIEPING_CRY} 
                    alt="Sad Teenieping" 
                    className="w-32 h-32 object-contain rounded-full border-4 border-blue-400 bg-white"
                    referrerPolicy="no-referrer"
                  />
                </motion.div>
              </motion.div>
            )}

            {teenieState === 'IDLE' && (
              <motion.div
                key="idle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute flex flex-col items-center"
              >
                <img 
                  src={TEENIEPING_CLAP} 
                  alt="Teenieping" 
                  className="w-32 h-32 object-contain rounded-full border-4 border-pink-200 bg-white"
                  referrerPolicy="no-referrer"
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

      </div>

      {/* Footer Instructions */}
      <footer className="absolute bottom-4 left-0 w-full text-center text-pink-300 text-xs font-medium">
        © 2026 티니핑 구구단 게임 • 어린이용 교육 게임
      </footer>
    </div>
  );
}
