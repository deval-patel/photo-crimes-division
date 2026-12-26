import './styles/tokens.css';
import './styles/base.css';
import './styles/noir.css';
import './styles/components.css';
import './styles/games.css';

import { detectFaces } from './lab/faces';
import { loadImageToCanvas } from './lab/imageUtils';
import { startRouter, type Route } from './router';
import { renderBoardView } from './ui/boardView';
import { renderCaseView } from './ui/caseView';
import { renderCertView } from './ui/certView';
import { renderIntakeView } from './ui/intakeView';
import { renderMissionView } from './ui/missionView';
import { renderQuickLabView } from './ui/quickLabView';
import { renderShell, type BeforeInstallPromptEvent } from './ui/shell';
import { renderVerdictView } from './ui/verdictView';
import type { FaceResult } from './types';

declare global {
  interface Window {
    __pcdRunFaceCheck?: (
      dataUrl: string,
    ) => Promise<{ faces: FaceResult[]; status: 'ok' | 'unavailable' }>;
  }
}

window.__pcdRunFaceCheck = async (dataUrl: string) => {
  const c = await loadImageToCanvas(dataUrl, 1024);
  return await detectFaces(c);
};

const root = document.getElementById('app');
if (!root) {
  throw new Error('Missing #app root container');
}

const shell = renderShell(root);

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  shell.setInstallPrompt(event as BeforeInstallPromptEvent);
});

window.addEventListener('appinstalled', () => {
  shell.setInstallPrompt(null);
});

function renderRoute(outlet: HTMLElement, route: Route): (() => void) | void {
  switch (route.name) {
    case 'intake':
      return renderIntakeView(outlet);
    case 'board':
      return renderBoardView(outlet);
    case 'case':
      return renderCaseView(outlet, route.id);
    case 'mission':
      return renderMissionView(outlet, route.id);
    case 'verdict':
      return renderVerdictView(outlet, route.id);
    case 'quick-lab':
      return renderQuickLabView(outlet);
    case 'certificate':
      return renderCertView(outlet);
  }
}

startRouter(shell.outlet, renderRoute, (route) => {
  shell.updateNav(route);
});
