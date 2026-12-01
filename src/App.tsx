import { useEffect, useMemo, useState } from 'react';
import { ExpressionPickerScreen } from './components/ExpressionPickerScreen';
import { FinalPlayerScreen } from './components/FinalPlayerScreen';
import { GeneratingScreen } from './components/GeneratingScreen';
import { HomeScreen } from './components/HomeScreen';
import { SceneSetupScreen } from './components/SceneSetupScreen';
import { StoryboardScreen } from './components/StoryboardScreen';
import { TopBar } from './components/TopBar';
import {
  createDemoProject,
  DEMO_EXPRESSION_IDS,
  HOME_HERO_IMAGE,
  PRELOADED_EXPRESSIONS,
} from './data/expressions';
import {
  computeProjectCacheKey,
  getCachedClip,
  loadCustomExpressions,
  saveCustomExpressions,
} from './lib/cache';
import { findExpressionsInText } from './lib/highlight';
import { buildClipPackage } from './lib/videoEngine';
import type {
  ExpressionItem,
  RenderedClipPackage,
  SceneConfig,
  ScreenId,
  StoryBeat,
  StoryboardProject,
} from './types';

const DEFAULT_SCENE: SceneConfig = {
  title: 'My Movie Expression Clip',
  place: 'A warm corner table at a campus café on a rainy afternoon',
  characters:
    'Mina (short wavy hair, cream cardigan) and Alex (round glasses, sage jacket)',
  situation:
    'Preparing for a class presentation together, hitting a funny little snag, and cheering each other up.',
  style: '2D animation',
  format: 'dialogue',
  speakerNames: ['Mina', 'Alex'],
};

export default function App() {
  const [screen, setScreen] = useState<ScreenId>('home');
  const [customExpressions, setCustomExpressions] = useState<ExpressionItem[]>(() =>
    loadCustomExpressions(),
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([
    ...DEMO_EXPRESSION_IDS.slice(0, 5),
  ]);
  const [scene, setScene] = useState<SceneConfig>(DEFAULT_SCENE);
  const [project, setProject] = useState<StoryboardProject | null>(null);
  const [renderedClip, setRenderedClip] = useState<RenderedClipPackage | null>(null);
  const [isDemoCached, setIsDemoCached] = useState(false);

  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [regeneratingBeatNumber, setRegeneratingBeatNumber] = useState<number | null>(
    null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [progress, setProgress] = useState({ percent: 0, message: '' });

  const allExpressions = useMemo(
    () => [...PRELOADED_EXPRESSIONS, ...customExpressions],
    [customExpressions],
  );

  // Check if the Demo sample is already cached in IndexedDB for instant replay
  useEffect(() => {
    const demo = createDemoProject();
    const key = computeProjectCacheKey(demo);
    void getCachedClip(key).then((found) => {
      if (found) setIsDemoCached(true);
    });
  }, []);

  const handleToggleExpression = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleAddCustomExpression = (
    item: Omit<ExpressionItem, 'id' | 'isCustom'>,
  ) => {
    const created: ExpressionItem = {
      ...item,
      id: `custom-${Date.now()}`,
      isCustom: true,
    };
    const next = [...customExpressions, created];
    setCustomExpressions(next);
    saveCustomExpressions(next);
    setSelectedIds((prev) => [...prev, created.id]);
  };

  const handleRemoveCustomExpression = (id: string) => {
    const next = customExpressions.filter((e) => e.id !== id);
    setCustomExpressions(next);
    saveCustomExpressions(next);
    setSelectedIds((prev) => prev.filter((x) => x !== id));
  };

  const handleTryDemo = async () => {
    setErrorMessage(null);
    const demoProject = createDemoProject();
    setProject(demoProject);
    setSelectedIds([...demoProject.selectedExpressionIds]);
    setScene(demoProject.scene);

    // If demo is already cached, replay immediately on the Final screen;
    // on the first click, show the Storyboard ready for one-click "Make the Video"
    const cacheKey = computeProjectCacheKey(demoProject);
    const cached = await getCachedClip(cacheKey);
    if (cached) {
      setIsDemoCached(true);
      setRenderedClip(cached);
      setScreen('final');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setRenderedClip(null);
    setScreen('storyboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMakeMyOwn = () => {
    setErrorMessage(null);
    setScreen('expressions');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGenerateStoryboard = async () => {
    setErrorMessage(null);
    setIsGeneratingScript(true);
    try {
      const chosen = allExpressions.filter((e) => selectedIds.includes(e.id));
      const res = await fetch('/api/script/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expressions: chosen,
          place: scene.place,
          characters: scene.characters,
          situation: scene.situation,
          style: scene.style,
          format: scene.format,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate storyboard.');
      }

      const nextProject: StoryboardProject = {
        id: `custom-${Date.now()}`,
        isDemo: false,
        scene: {
          ...scene,
          title: data.title || scene.title || 'My Movie Expression Clip',
          speakerNames: data.speakerNames ?? scene.speakerNames,
        },
        selectedExpressionIds: [...selectedIds],
        beats: data.beats as StoryBeat[],
      };

      setProject(nextProject);
      setRenderedClip(null);
      setScreen('storyboard');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Something went wrong while creating the storyboard.',
      );
    } finally {
      setIsGeneratingScript(false);
    }
  };

  const handleUpdateBeat = (beatNumber: number, updated: StoryBeat) => {
    setProject((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        beats: prev.beats.map((b) => (b.beatNumber === beatNumber ? updated : b)),
      };
    });
    setRenderedClip(null);
  };

  const handleRegenerateBeat = async (beat: StoryBeat) => {
    if (!project) return;
    setErrorMessage(null);
    setRegeneratingBeatNumber(beat.beatNumber);

    try {
      const selectedPool = allExpressions.filter((e) =>
        project.selectedExpressionIds.includes(e.id),
      );
      const beatMatched = findExpressionsInText(
        beat.lines.map((l) => l.text).join(' '),
        selectedPool.length > 0 ? selectedPool : allExpressions,
      );

      const res = await fetch('/api/script/regenerate-beat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          beat,
          scene: project.scene,
          requiredExpressions: beatMatched,
          keepImage: project.isDemo,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not regenerate this beat.');
      }

      handleUpdateBeat(beat.beatNumber, data.beat as StoryBeat);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not regenerate this beat.',
      );
    } finally {
      setRegeneratingBeatNumber(null);
    }
  };

  const handleMakeVideo = async () => {
    if (!project) return;
    setErrorMessage(null);

    // Check cache first so replays open immediately
    const cacheKey = computeProjectCacheKey(project);
    const cached = await getCachedClip(cacheKey);
    if (cached) {
      setRenderedClip(cached);
      if (project.isDemo) setIsDemoCached(true);
      setScreen('final');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setScreen('generating');
    setProgress({ percent: 8, message: 'Warming up your animated studio...' });
    window.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      const pkg = await buildClipPackage(project, (update) => {
        setProgress(update);
      });
      setRenderedClip(pkg);
      if (project.isDemo) setIsDemoCached(true);
      setScreen('final');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not build your video clip.',
      );
      setScreen('storyboard');
    }
  };

  const selectedExpressions = useMemo(
    () => allExpressions.filter((e) => selectedIds.includes(e.id)),
    [allExpressions, selectedIds],
  );

  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#2D241C] flex flex-col">
      <TopBar
        currentScreen={screen}
        canOpenStoryboard={project !== null}
        canOpenFinal={project !== null && renderedClip !== null}
        onNavigate={(next) => {
          setErrorMessage(null);
          setScreen(next);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onStartDemo={() => void handleTryDemo()}
      />

      <div className="flex-1">
        {screen === 'home' && (
          <HomeScreen
            onTryDemo={() => void handleTryDemo()}
            onMakeMyOwn={handleMakeMyOwn}
            isDemoCached={isDemoCached}
          />
        )}

        {screen === 'expressions' && (
          <ExpressionPickerScreen
            allExpressions={allExpressions}
            selectedIds={selectedIds}
            onToggleExpression={handleToggleExpression}
            onAddCustomExpression={handleAddCustomExpression}
            onRemoveCustomExpression={handleRemoveCustomExpression}
            onNext={() => {
              setErrorMessage(null);
              setScreen('scene');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {screen === 'scene' && (
          <SceneSetupScreen
            scene={scene}
            selectedExpressions={selectedExpressions}
            isGenerating={isGeneratingScript}
            errorMessage={errorMessage}
            onChangeScene={setScene}
            onBack={() => setScreen('expressions')}
            onGenerateStoryboard={() => void handleGenerateStoryboard()}
          />
        )}

        {screen === 'storyboard' && project && (
          <StoryboardScreen
            project={project}
            allExpressions={allExpressions}
            regeneratingBeatNumber={regeneratingBeatNumber}
            errorMessage={errorMessage}
            onUpdateBeat={handleUpdateBeat}
            onRegenerateBeat={(beat) => void handleRegenerateBeat(beat)}
            onBack={() => setScreen('scene')}
            onMakeVideo={() => void handleMakeVideo()}
          />
        )}

        {screen === 'generating' && project && (
          <GeneratingScreen
            title={project.scene.title}
            percent={progress.percent}
            message={progress.message}
            previewImage={project.beats[0]?.imageUrl || HOME_HERO_IMAGE}
          />
        )}

        {screen === 'final' && project && renderedClip && (
          <FinalPlayerScreen
            project={project}
            clip={renderedClip}
            allExpressions={allExpressions}
            onBackToStoryboard={() => {
              setScreen('storyboard');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onStartNew={() => {
              setScreen('expressions');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
      </div>
    </div>
  );
}
