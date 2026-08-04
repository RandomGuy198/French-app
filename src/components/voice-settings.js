import { get, put } from '../lib/db.js';
import { speak } from '../lib/tts.js';
import { icons } from '../lib/icons.js';

const SETTINGS_KEY = 'voiceSettings';

const DEFAULTS = {
  voiceRate: 0.85,
  voicePitch: 1,
  autoPlay: true,
  showIPA: true,
  showExamples: true,
};

export async function getVoiceSettings() {
  const saved = await get('settings', SETTINGS_KEY);
  if (saved) {
    const { key, ...rest } = saved;
    return { ...DEFAULTS, ...rest };
  }
  return { ...DEFAULTS };
}

export async function saveVoiceSettings(settings) {
  await put('settings', { key: SETTINGS_KEY, ...settings });
}

export async function renderVoiceSettings(container) {
  const settings = await getVoiceSettings();

  container.innerHTML = `
    <div class="anim-fade-up">
      <div class="flex items-center gap-8 mb-16">
        <button class="btn btn-icon btn-outline" onclick="history.back()" style="min-height:36px;width:36px">
          ${icons.chevronLeft}
        </button>
        <h2 style="font-size:1.15rem;font-weight:800;color:var(--gray-800)">Voice Settings</h2>
      </div>

      <div class="card mb-16">
        <div class="card-header">Speech</div>
        <div class="card-body">
          <div class="mb-16">
            <div class="flex justify-between items-center mb-8">
              <label class="label" style="margin-bottom:0">Speech Rate</label>
              <span class="text-sm font-bold text-indigo" id="rateValue">${settings.voiceRate.toFixed(2)}x</span>
            </div>
            <input type="range" class="range-input" id="voiceRate"
              min="0.5" max="2" step="0.05" value="${settings.voiceRate}">
          </div>
          <div>
            <div class="flex justify-between items-center mb-8">
              <label class="label" style="margin-bottom:0">Voice Pitch</label>
              <span class="text-sm font-bold text-indigo" id="pitchValue">${settings.voicePitch.toFixed(2)}</span>
            </div>
            <input type="range" class="range-input" id="voicePitch"
              min="0.5" max="2" step="0.05" value="${settings.voicePitch}">
          </div>
        </div>
      </div>

      <div class="card mb-16">
        <div class="card-header">Display</div>
        <div class="card-body">
          <div class="flex justify-between items-center" style="padding:10px 0;border-bottom:1px solid var(--gray-100)">
            <div>
              <div class="font-bold text-sm">Auto-play Audio</div>
              <div class="text-xs text-gray">Play words automatically on reveal</div>
            </div>
            <label class="toggle">
              <input type="checkbox" id="autoPlay" ${settings.autoPlay ? 'checked' : ''}>
              <span class="toggle-slider"></span>
            </label>
          </div>
          <div class="flex justify-between items-center" style="padding:10px 0;border-bottom:1px solid var(--gray-100)">
            <div>
              <div class="font-bold text-sm">Show IPA Pronunciation</div>
              <div class="text-xs text-gray">Display phonetic transcription</div>
            </div>
            <label class="toggle">
              <input type="checkbox" id="showIPA" ${settings.showIPA ? 'checked' : ''}>
              <span class="toggle-slider"></span>
            </label>
          </div>
          <div class="flex justify-between items-center" style="padding:10px 0">
            <div>
              <div class="font-bold text-sm">Show Example Sentences</div>
              <div class="text-xs text-gray">Display example sentences on cards</div>
            </div>
            <label class="toggle">
              <input type="checkbox" id="showExamples" ${settings.showExamples ? 'checked' : ''}>
              <span class="toggle-slider"></span>
            </label>
          </div>
        </div>
      </div>

      <div class="card mb-16">
        <div class="card-header">Test</div>
        <div class="card-body">
          <p class="text-sm text-gray mb-12">Preview your current voice settings with a sample sentence.</p>
          <button class="btn btn-primary btn-block" id="testVoiceBtn">
            ${icons.volume}
            <span>Test Voice</span>
          </button>
        </div>
      </div>
    </div>
  `;

  const rateInput = container.querySelector('#voiceRate');
  const pitchInput = container.querySelector('#voicePitch');
  const rateDisplay = container.querySelector('#rateValue');
  const pitchDisplay = container.querySelector('#pitchValue');
  const autoPlayToggle = container.querySelector('#autoPlay');
  const showIPAToggle = container.querySelector('#showIPA');
  const showExamplesToggle = container.querySelector('#showExamples');
  const testBtn = container.querySelector('#testVoiceBtn');

  function gatherCurrent() {
    return {
      voiceRate: parseFloat(rateInput.value),
      voicePitch: parseFloat(pitchInput.value),
      autoPlay: autoPlayToggle.checked,
      showIPA: showIPAToggle.checked,
      showExamples: showExamplesToggle.checked,
    };
  }

  async function persist() {
    await saveVoiceSettings(gatherCurrent());
  }

  rateInput.addEventListener('input', () => {
    rateDisplay.textContent = `${parseFloat(rateInput.value).toFixed(2)}x`;
    persist();
  });

  pitchInput.addEventListener('input', () => {
    pitchDisplay.textContent = `${parseFloat(pitchInput.value).toFixed(2)}`;
    persist();
  });

  autoPlayToggle.addEventListener('change', persist);
  showIPAToggle.addEventListener('change', persist);
  showExamplesToggle.addEventListener('change', persist);

  testBtn.addEventListener('click', () => {
    const { voiceRate } = gatherCurrent();
    speak('Bonjour, comment allez-vous aujourd\'hui?', 'fr', voiceRate);
  });
}
