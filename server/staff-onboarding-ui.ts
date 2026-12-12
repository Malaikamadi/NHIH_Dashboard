export const onboardingStyles = `
.onboarding-plan{display:grid;gap:.8rem;padding:clamp(1rem,3vw,1.6rem)}
.onboarding-plan h2,.onboarding-plan h3,.onboarding-plan p{margin:0}
.onboarding-plan progress{width:100%;accent-color:#329483}
.onboarding-plan dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:.75rem;margin:0}
.onboarding-plan dt{font-weight:700}.onboarding-plan dd{margin:0;overflow-wrap:anywhere}
.onboarding-plan button,.onboarding-guide button{width:auto;margin:0}
.onboarding-plan form{display:grid;gap:.6rem;max-width:36rem}
.onboarding-plan label{margin:0}
.onboarding-plan textarea{min-height:5rem}
.onboarding-plan ul{display:grid;gap:.4rem;margin:0;padding-left:1.25rem}
.onboarding-guide{width:min(860px,calc(100% - 24px));max-height:88dvh;overflow:auto;padding:clamp(1rem,3vw,1.8rem);border:1px solid #7eaaa5;border-radius:16px;background:Canvas;color:CanvasText;color-scheme:inherit}
.onboarding-guide::backdrop{background:#071f22ad}
.onboarding-guide header,.onboarding-guide footer{display:flex;align-items:center;justify-content:space-between;gap:.75rem;flex-wrap:wrap}
.onboarding-guide-layout{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,245px),1fr));gap:1rem;padding:1rem 0}
.onboarding-guide-layout article,.onboarding-guide-layout aside{border:1px solid #7eaaa5;border-radius:12px;padding:1rem;min-width:0;overflow-wrap:anywhere}
.onboarding-guide [data-guide-question]{display:block;text-align:left;margin:.5rem 0}
`

export const onboardingMarkup = `
<section class="workspace-card onboarding-plan" id="staffOnboarding" aria-labelledby="onboardingTitle" hidden>
  <h2 id="onboardingTitle">Your first-week checklist</h2>
  <p id="onboardingProgressText" role="status"></p>
  <progress id="onboardingProgress" max="3" aria-label="Onboarding progress"></progress>
  <dl>
    <div><dt>Supervisor</dt><dd id="onboardingSupervisor"></dd></div>
    <div><dt>Onboarding buddy</dt><dd id="onboardingBuddy"></dd></div>
    <div><dt>Orientation · Freetown time</dt><dd id="onboardingOrientation"></dd></div>
  </dl>
  <ul><li>Account activated</li><li id="onboardingGuideStatus"></li><li id="onboardingAccessStatus"></li></ul>
  <div><button type="button" id="onboardingOpenGuide">Open induction guide</button></div>
</section>
<dialog class="onboarding-guide" id="onboardingGuide" aria-labelledby="onboardingGuideTitle">
  <header><h2 id="onboardingGuideTitle">Induction guide</h2><button type="button" id="onboardingCloseGuide">Close</button></header>
  <div class="onboarding-guide-layout">
    <article><h3 tabindex="-1" id="onboardingPageTitle"></h3><p id="onboardingPageText"></p>
      <button type="button" id="onboardingNextPage"></button>
    </article>
    <aside><h3>Ask this document</h3>
      <button type="button" data-guide-question="0">When and where do I report?</button>
      <button type="button" data-guide-question="1">What do I need for my first assignment?</button>
      <div id="onboardingAnswer" hidden><p id="onboardingAnswerText" aria-live="polite"></p><button type="button" id="onboardingSource"></button></div>
    </aside>
  </div>
  <footer><button type="button" id="onboardingRead">Mark guide as read</button><p id="onboardingReadStatus" role="status"></p></footer>
</dialog>`

export const onboardingAdminMarkup = `
<section class="onboarding-plan" aria-labelledby="onboardingAdminTitle">
  <h3 id="onboardingAdminTitle">First-week plans</h3>
  <label for="onboardingMember">Staff member</label><select id="onboardingMember"></select>
  <p id="onboardingAdminStatus" role="status"></p>
  <form id="onboardingForm" hidden>
    <label>Supervisor<input name="supervisor" required maxlength="150"></label>
    <label>Onboarding buddy<input name="buddy" required maxlength="150"></label>
    <label>Orientation date and time · Freetown<input name="orientation" required type="datetime-local"></label>
    <label>Where to report<input name="venue" required maxlength="200"></label>
    <label>First assignment<textarea name="assignment" required maxlength="500"></textarea></label>
    <label>Access to confirm<textarea name="access" required maxlength="300"></textarea></label>
    <div><button type="submit">Save onboarding plan</button></div>
  </form>
  <div><button type="button" id="onboardingConfirmAccess" hidden>Confirm access is ready</button></div>
  <p id="onboardingAdminMessage" role="status"></p>
</section>`

export const onboardingScript = `
const onboardingElement = id => document.getElementById(id);
const orientationFormat = new Intl.DateTimeFormat('en-SL', {
  dateStyle:'medium', timeStyle:'short', timeZone:'Africa/Freetown'
});
let onboardingPages = [];
let onboardingVersion;
let onboardingPage = 0;
let onboardingSourcePage = 0;

function showOnboardingPage(index) {
  onboardingPage = index;
  const titles = ['Your first day', 'First assignment and access'];
  onboardingElement('onboardingPageTitle').textContent = titles[index];
  onboardingElement('onboardingPageText').textContent = onboardingPages[index];
  onboardingElement('onboardingNextPage').textContent = 'Page ' + (2 - index) + ' · ' + titles[1 - index];
}

async function loadOnboarding() {
  const panel = onboardingElement('staffOnboarding');
  try {
    const plan = await request('onboarding');
    if (!plan) { panel.hidden = true; return; }
    const orientation = orientationFormat.format(new Date(plan.orientation_at));
    const count = 1 + Number(Boolean(plan.guide_read_at)) + Number(Boolean(plan.access_ready_at));
    onboardingElement('onboardingProgress').value = count;
    onboardingElement('onboardingProgressText').textContent = count + ' of 3 steps complete';
    onboardingElement('onboardingSupervisor').textContent = plan.supervisor;
    onboardingElement('onboardingBuddy').textContent = plan.buddy;
    onboardingElement('onboardingOrientation').textContent = orientation + ' · ' + plan.venue;
    onboardingElement('onboardingGuideStatus').textContent = plan.guide_read_at ? 'Induction guide read' : 'Read your induction guide';
    onboardingElement('onboardingAccessStatus').textContent =
      (plan.access_ready_at ? 'Access confirmed · ' : 'Access awaiting confirmation · ') + plan.access_required;
    onboardingPages = [
      'Report to ' + plan.venue + ' on ' + orientation + ' (Freetown time). Your supervisor is ' + plan.supervisor + ' and your onboarding buddy is ' + plan.buddy + '.',
      plan.assignment + ' Access to confirm · ' + plan.access_required
    ];
    onboardingVersion = plan.guide_version;
    onboardingElement('onboardingRead').disabled = Boolean(plan.guide_read_at);
    panel.hidden = false;
  } catch (error) {
    console.error('Onboarding plan could not be loaded', error);
  }
}

const onboardingRoster = new Map();
const onboardingMember = onboardingElement('onboardingMember');
const onboardingForm = onboardingElement('onboardingForm');
const onboardingAdminMessage = onboardingElement('onboardingAdminMessage');
const onboardingAccess = onboardingElement('onboardingConfirmAccess');

function renderOnboardingPlan() {
  const plan = onboardingRoster.get(onboardingMember.value);
  onboardingForm.hidden = !plan;
  onboardingAccess.hidden = !plan?.created_at || Boolean(plan.access_ready_at);
  for (const field of ['supervisor','buddy','venue','assignment']) onboardingForm.elements[field].value = plan?.[field] ?? '';
  onboardingForm.elements.orientation.value = plan?.orientation_at ? new Date(plan.orientation_at).toISOString().slice(0,16) : '';
  onboardingForm.elements.access.value = plan?.access_required ?? '';
  const count = Number(Boolean(plan?.activated)) + Number(Boolean(plan?.guide_read_at)) + Number(Boolean(plan?.access_ready_at));
  onboardingElement('onboardingAdminStatus').textContent = plan?.created_at
    ? count + ' of 3 steps complete · ' + (plan.access_ready_at ? 'Access confirmed' : 'Access awaiting confirmation')
    : plan ? 'No onboarding plan yet' : 'Select a staff member';
}

async function loadOnboardingAdmin() {
  try {
    const roster = await request('onboarding/manage');
    const selected = onboardingMember.value;
    onboardingRoster.clear();
    onboardingMember.replaceChildren(new Option('Select a staff member', ''));
    for (const plan of roster) {
      onboardingRoster.set(plan.member_id, plan);
      onboardingMember.add(new Option(plan.full_name + ' · ' + plan.job_title + (plan.created_at ? ' · Plan assigned' : ''), plan.member_id));
    }
    onboardingMember.value = onboardingRoster.has(selected) ? selected : '';
    renderOnboardingPlan();
  } catch (error) {
    onboardingAdminMessage.textContent = error.message;
  }
}

if (onboardingMember) {
  onboardingMember.onchange = () => {
    onboardingAdminMessage.textContent = '';
    renderOnboardingPlan();
  };
  async function saveOnboarding(path, payload, message, button) {
    button.disabled = true;
    try {
      await request(path, payload);
      onboardingAdminMessage.textContent = message;
      await loadOnboardingAdmin();
      await loadOnboarding();
    } catch (error) {
      onboardingAdminMessage.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  }
  onboardingForm.onsubmit = event => {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(onboardingForm));
    const orientation = new Date(fields.orientation + 'Z');
    if (Number.isNaN(orientation.valueOf())) {
      onboardingAdminMessage.textContent = 'Enter a valid orientation date and time.';
      return;
    }
    void saveOnboarding('onboarding/manage', { ...fields, memberId:onboardingMember.value, orientation:orientation.toISOString() }, 'Onboarding plan saved.', event.submitter);
  };
  onboardingAccess.onclick = () => {
    const plan = onboardingRoster.get(onboardingMember.value);
    if (plan) void saveOnboarding('onboarding/manage/access', { memberId:plan.member_id, access:plan.access_required }, 'Access recorded as ready.', onboardingAccess);
  };

  const guideDialog = onboardingElement('onboardingGuide');
  onboardingElement('onboardingOpenGuide').onclick = () => {
    showOnboardingPage(0);
    onboardingElement('onboardingAnswer').hidden = true;
    onboardingElement('onboardingReadStatus').textContent = '';
    guideDialog.showModal();
  };
  onboardingElement('onboardingCloseGuide').onclick = () => guideDialog.close();
  onboardingElement('onboardingNextPage').onclick = () => showOnboardingPage(1 - onboardingPage);
  for (const button of guideDialog.querySelectorAll('[data-guide-question]')) {
    button.onclick = () => {
      onboardingSourcePage = Number(button.dataset.guideQuestion);
      onboardingElement('onboardingAnswerText').textContent = onboardingPages[onboardingSourcePage];
      onboardingElement('onboardingSource').textContent = 'View page ' + (onboardingSourcePage + 1);
      onboardingElement('onboardingAnswer').hidden = false;
    };
  }
  onboardingElement('onboardingSource').onclick = () => {
    showOnboardingPage(onboardingSourcePage);
    onboardingElement('onboardingPageTitle').focus();
  };
  onboardingElement('onboardingRead').onclick = async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await request('onboarding/read', { version:onboardingVersion });
      await loadOnboarding();
      guideDialog.close();
    } catch (error) {
      onboardingElement('onboardingReadStatus').textContent = error.message;
      button.disabled = false;
    }
  };
}
`
