export const taskReviewsMarkup = `
<article class="tile" id="taskReviews" hidden>
  <h2>Task Reviews</h2>
  <p id="taskReviewStatus" role="status"></p>
  <div id="reviewQueue" class="work-list"></div>
  <section id="referenceManager" hidden>
    <h3>Add a reference file</h3>
    <form id="referenceForm">
      <label for="referenceTask">Task</label><select id="referenceTask" required></select>
      <label for="referenceFile">File from My Files</label><select id="referenceFile" required></select>
      <button>Attach reference file</button>
    </form>
  </section>
</article>
`

export const taskSubmissionsScript = String.raw`
const reviewLabels = {awaiting_review:'Awaiting review',changes_requested:'Changes requested',approved:'Approved'};
let submissionStates = new Map();
const submissionRequest = (path, body) => request('task-submissions/' + path, body);

function updateSubmissionLabel(details) {
  const state = submissionStates.get(details.dataset.taskId);
  const title = details.querySelector('summary');
  const label = title.dataset.taskLabel + (state ? ' · ' + reviewLabels[state.status] : '');
  if (title.textContent !== label) title.textContent = label;
}
async function refreshTaskAttention() {
  if (!current || document.hidden) return;
  try {
    const attention = await submissionRequest('attention');
    submissionStates = new Map(attention.submissions.map(state => [state.task_id,state]));
    const button = document.querySelector('[data-panel=taskReviews]');
    const label = attention.pending ? 'Task Reviews (' + attention.pending + ')' : 'Task Reviews';
    if (button.textContent !== label) button.textContent = label;
    for (const details of document.querySelectorAll('#operationsTasks details[data-task-id]')) {
      updateSubmissionLabel(details);
      const section = details.querySelector('.task-submit');
      const nextStatus = submissionStates.get(details.dataset.taskId)?.status ?? '';
      if (section && section.dataset.workflowStatus !== undefined && section.dataset.workflowStatus !== nextStatus) {
        if (details.open) void loadTaskSubmission(section,{id:details.dataset.taskId});
        else section.replaceChildren();
      }
    }
  } catch {
    // Assigned tasks remain usable if the review service is temporarily unavailable.
  }
}

function attachmentLink(kind, file) {
  const link = document.createElement('a');
  link.href = '/api/account/task-submissions/' + kind + '/' + file.id;
  link.textContent = file.name;
  return link;
}
function reviewField(label, input) {
  const field = document.createElement('label');
  field.textContent = label;
  input.setAttribute('aria-label',label);
  field.append(input);
  return field;
}
async function activePersonalFiles() {
  const data = await fileRequest('list');
  const folders = new Map(data.folders.map(folder => [folder.id,folder.name]));
  return data.files.filter(file => !file.deleted_at).map(file =>
    [file.id, (folders.has(file.folder_id) ? folders.get(file.folder_id) + ' / ' : '') + file.name]);
}

function installTaskSubmission(details, task) {
  const section = document.createElement('div');
  section.className = 'task-submit';
  details.append(section);
  details.addEventListener('toggle', () => {
    if (details.open && !section.childElementCount) void loadTaskSubmission(section,task);
  });
  if (details.open) void loadTaskSubmission(section,task);
}

async function loadTaskSubmission(section, task) {
  delete section.dataset.workflowStatus;
  const status = paragraph('Loading attachments…');
  section.replaceChildren(status);
  try {
    const data = await submissionRequest('task/' + encodeURIComponent(task.id));
    const reference = document.createElement('section');
    const refTitle = document.createElement('h4');
    refTitle.textContent = 'Reference files';
    reference.append(refTitle);
    for (const file of data.references) {
      const line = paragraph('');
      line.append(attachmentLink('reference',file));
      reference.append(line);
    }
    if (!data.references.length) reference.append(paragraph('No reference files attached.'));
    const submission = document.createElement('section');
    const heading = document.createElement('h4');
    heading.textContent = 'Your submission';
    submission.append(heading);
    for (const item of data.submissions) {
      const row = document.createElement('div');
      row.className = 'submission-history';
      row.append(attachmentLink('submission',item),paragraph(
        reviewLabels[item.status] + ' · Reviewer: ' + item.reviewer));
      if (item.note) row.append(paragraph(item.note));
      if (item.review_note) row.append(paragraph('Reviewer feedback: ' + item.review_note));
      submission.append(row);
    }
    section.replaceChildren(reference,submission);
    const latest = data.submissions[0];
    section.dataset.workflowStatus = latest?.status ?? '';
    if (data.completed || (latest && latest.status !== 'changes_requested')) return;
    if (!data.reviewer) {
      submission.append(paragraph('A reviewer needs an active Staff Access account before you can submit.'));
      return;
    }
    const form = document.createElement('form');
    const choice = document.createElement('select');
    const upload = document.createElement('input');
    upload.type = 'file';
    upload.accept = fileEl('uploadFiles').accept;
    const note = document.createElement('textarea');
    note.maxLength = 2000;
    note.rows = 2;
    const submit = document.createElement('button');
    submit.textContent = latest ? 'Resubmit for review' : 'Submit for review';
    const result = paragraph('');
    result.setAttribute('role','status');
    setOptions(choice,[['','Choose a file from My Files'],...await activePersonalFiles()]);
    upload.onchange = () => { if (upload.files.length) choice.value = ''; };
    choice.onchange = () => { if (choice.value) upload.value = ''; };
    form.append(reviewField('File from My Files',choice),reviewField('Or upload a file',upload),
      reviewField('Note to reviewer (optional)',note),paragraph('Reviewer: ' + data.reviewer),submit,result);
    submission.append(form);
    form.onsubmit = async event => {
      event.preventDefault();
      if (!choice.value && !upload.files.length) {
        result.textContent = 'Choose or upload a file first.';
        return;
      }
      submit.disabled = true;
      try {
        let selected = choice.value;
        if (upload.files.length) {
          const file = upload.files[0];
          if (file.size > 15 * 1024 * 1024) throw Error('Maximum file size is 15 MB.');
          const body = new FormData();
          body.append('file',file);
          const response = await fetch('/api/account/personal-files/upload',{method:'POST',body});
          const data = await response.json();
          if (!response.ok) throw Error(data.error || 'Upload failed');
          selected = data.id;
          choice.append(new Option(file.name,selected));
          choice.value = selected;
          upload.value = '';
        }
        await submissionRequest('task/' + encodeURIComponent(task.id) + '/submit',{file:selected,note:note.value});
        await loadTaskSubmission(section,task);
        await Promise.all([refreshTaskAttention(),loadPersonalFiles()]);
      } catch (error) { result.textContent = error.message; }
      finally { submit.disabled = false; }
    };
  } catch (error) {
    status.textContent = error.message;
    if (!status.isConnected) section.append(status);
  }
}

async function loadTaskReviews() {
  const list = document.getElementById('reviewQueue');
  const status = document.getElementById('taskReviewStatus');
  try {
    const data = await submissionRequest('queue');
    list.replaceChildren();
    if (!data.reviews.length) list.append(paragraph('No submissions to review yet.'));
    for (const item of data.reviews) {
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = item.title + ' · ' + item.assignee + ' · ' + reviewLabels[item.status];
      details.append(summary,attachmentLink('submission',item));
      if (item.note) details.append(paragraph(item.note));
      if (item.review_note) details.append(paragraph('Reviewer feedback: ' + item.review_note));
      if (item.status === 'awaiting_review') {
        const form = document.createElement('form');
        const note = document.createElement('textarea');
        note.maxLength = 2000;
        note.rows = 2;
        const actions = document.createElement('div');
        actions.className = 'files-controls';
        for (const [decision,label] of [['approved','Approve'],['changes_requested','Request changes']]) {
          const button = document.createElement('button');
          button.name = 'decision';
          button.value = decision;
          button.textContent = label;
          actions.append(button);
        }
        const result = paragraph('');
        result.setAttribute('role','status');
        form.append(reviewField('Review feedback',note),actions,result);
        details.append(form);
        form.onsubmit = async event => {
          event.preventDefault();
          const decision = event.submitter.value;
          if (decision === 'changes_requested' && !note.value.trim()) {
            result.textContent = 'Explain what needs to change.';
            return;
          }
          const buttons = [...actions.querySelectorAll('button')];
          buttons.forEach(button => { button.disabled = true; });
          try {
            await submissionRequest('submission/' + item.id + '/review',{decision,note:note.value});
            status.textContent = decision === 'approved' ? 'Submission approved.' : 'Changes requested.';
            await Promise.all([loadTaskReviews(),refreshTaskAttention()]);
          } catch (error) { result.textContent = error.message; }
          finally { buttons.forEach(button => { button.disabled = false; }); }
        };
      }
      list.append(details);
    }
    document.getElementById('referenceManager').hidden = !data.tasks.length;
    if (data.tasks.length) {
      const taskPicker = document.getElementById('referenceTask');
      const previous = taskPicker.value;
      const tasks = data.tasks.map(task => [task.id,task.title]);
      setOptions(taskPicker,[['','Choose a task'],...tasks]);
      if (tasks.some(([id]) => id === previous)) taskPicker.value = previous;
      setOptions(document.getElementById('referenceFile'),[['','Choose a file'],...await activePersonalFiles()]);
    }
  } catch (error) { status.textContent = error.message; }
}
document.getElementById('referenceForm').onsubmit = async event => {
  event.preventDefault();
  const task = document.getElementById('referenceTask').value;
  const file = document.getElementById('referenceFile').value;
  const status = document.getElementById('taskReviewStatus');
  const button = event.submitter;
  button.disabled = true;
  try {
    await submissionRequest('task/' + encodeURIComponent(task) + '/references',{file});
    status.textContent = 'Reference file attached.';
  } catch (error) { status.textContent = error.message; }
  finally { button.disabled = false; }
};
setInterval(refreshTaskAttention,30000);
document.addEventListener('visibilitychange',refreshTaskAttention);
`
