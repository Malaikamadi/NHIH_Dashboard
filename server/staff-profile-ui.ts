export const staffProfileMarkup = `
<h2>Profile &amp; Settings</h2>
<div class="profile-layout">
<nav class="profile-nav" aria-label="Profile settings">
  <button type="button" data-profile-section="profileDetails" aria-current="true">My Profile</button>
  <button type="button" data-profile-section="profileSecurity">Account &amp; Security</button>
  <button type="button" data-profile-section="profileNotifications">Notifications</button>
</nav>
<div class="profile-content">
<section id="profileDetails">
  <form id="editStaffProfile">
    <div class="profile-section-head"><h3>My Profile</h3><button type="button" class="files-secondary" id="editProfileButton" disabled>Edit profile</button></div>
    <div class="profile-photo-row">
      <div class="nhih-avatar" id="profileAvatar" aria-label="Default NHIH avatar"><span aria-hidden="true">+</span><small>NHIH</small></div>
      <img id="profileAvatarImage" alt="Profile picture" hidden>
      <div><strong>Profile picture</strong><p id="profilePictureLabel">Default NHIH avatar</p></div>
      <div class="files-controls" id="profilePictureActions" hidden>
        <button type="button" class="files-secondary" id="changeProfilePicture">Change picture</button>
        <button type="button" class="files-secondary" id="removeProfilePicture">Use default</button>
      </div>
      <input type="file" id="profilePictureInput" accept="image/jpeg,image/png,image/webp" hidden>
    </div>
    <div class="profile-fields">
      <label>Full Name<input name="fullName" autocomplete="name" required maxlength="200" readonly></label>
      <label>Email Address<input name="email" type="email" autocomplete="email" maxlength="254" readonly></label>
      <label>Phone Number<input name="phone" type="tel" autocomplete="tel" maxlength="40" readonly></label>
      <label>Designation<input name="designation" autocomplete="organization-title" maxlength="150" required readonly></label>
      <label class="profile-wide">About<textarea name="about" maxlength="1200" rows="3" readonly></textarea></label>
    </div>
    <div class="profile-form-footer">
      <p id="profileSaveStatus" role="status"></p>
      <div class="files-controls" id="profileEditActions" hidden><button type="button" id="cancelProfileEdit" class="files-secondary">Cancel</button><button id="saveProfile">Save changes</button></div>
    </div>
  </form>
</section>
<section id="profileSecurity" hidden>
  <div class="profile-section-head"><h3>Account &amp; Security</h3></div>
  <div class="profile-padded">
    <dl><div><dt>Username</dt><dd id="profileUsername"></dd></div><div><dt>Functional groups</dt><dd id="personalGroups"></dd></div></dl>
    <form id="staffPasswordForm" novalidate>
      <h4>Change password</h4>
      <label>Current password<input id="currentStaffPassword" type="password" autocomplete="current-password" maxlength="1024" required></label><p id="currentStaffPasswordError" class="credential-field-error" hidden></p>
      <label>New password<input id="newStaffPassword" type="password" autocomplete="new-password" minlength="12" maxlength="1024" required></label><p id="newStaffPasswordError" class="credential-field-error" hidden></p>
      <label>Confirm new password<input id="confirmStaffPassword" type="password" autocomplete="new-password" minlength="12" maxlength="1024" required></label><p id="confirmStaffPasswordError" class="credential-field-error" hidden></p>
      <p>Changing your password signs out your other sessions.</p>
      <button>Change password</button><p id="staffPasswordStatus" role="status"></p>
    </form>
  </div>
</section>
<section id="profileNotifications" hidden>
  <div class="profile-section-head"><h3>Notifications</h3></div>
  <div class="profile-padded"><label class="staff-preference"><input id="showHeaderBadge" type="checkbox" checked> Show the unread-message badge in the header</label><p>This preference applies to this browser.</p></div>
</section>
</div>
</div>
`

export const staffProfileScript = String.raw`
const prefEl = id => document.getElementById(id);
const profileForm = prefEl('editStaffProfile');
const profileFields = [...profileForm.querySelectorAll('[name]')];
const profileStatus = prefEl('profileSaveStatus');
let savedStaffProfile, profileEditing = false, profileLoading = false, profileBusy = false, pictureLoading = false;
let photoAction = 'keep', draftPicture, draftUrl, savedPictureUrl='', pictureGeneration = 0;
const profileThemes = ['light','dark'];

function applyStaffTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const next = theme==='dark' ? 'Light mode' : 'Dark mode';
  for (const button of document.querySelectorAll('[data-staff-theme]')) {
    button.querySelector('.theme-icon').textContent=theme==='dark'?'☀':'☾';
    button.querySelector('.theme-label').textContent=next;
    button.setAttribute('aria-label','Switch to '+next.toLowerCase());
  }
}
function preferredStaffTheme() {
  const fromUrl = new URLSearchParams(location.search).get('theme');
  if (profileThemes.includes(fromUrl)) return fromUrl;
  try {
    const saved=localStorage.getItem('nhih-theme');
    if (profileThemes.includes(saved)) return saved;
  } catch {}
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
applyStaffTheme(preferredStaffTheme());
for (const button of document.querySelectorAll('[data-staff-theme]')) button.onclick=()=>{
  const next=document.documentElement.dataset.theme==='dark'?'light':'dark';
  applyStaffTheme(next);
  try {localStorage.setItem('nhih-theme',next);} catch {}
};

function showProfileSection(id) {
  for (const button of document.querySelectorAll('[data-profile-section]')) {
    const active=button.dataset.profileSection===id;
    button.setAttribute('aria-current',String(active));
    prefEl(button.dataset.profileSection).hidden=!active;
  }
}
for(const button of document.querySelectorAll('[data-profile-section]')) {
  button.onclick=()=>showProfileSection(button.dataset.profileSection);
}
function showProfilePicture(url, custom) {
  const image=prefEl('profileAvatarImage');
  image.hidden=!url;
  prefEl('profileAvatar').hidden=Boolean(url);
  if (url) image.src=url; else image.removeAttribute('src');
  prefEl('profilePictureLabel').textContent=custom?'Custom profile picture':'Default NHIH avatar';
}
function renderSavedStaffProfile(data) {
  if(savedStaffProfile && JSON.stringify(savedStaffProfile)===JSON.stringify(data)) return;
  savedStaffProfile=data;
  for(const field of profileFields) field.value=data[field.name]||'';
  prefEl('profileUsername').textContent=data.username;
  prefEl('personalGroups').textContent=data.groups.join(', ')||'No group assigned';
  savedPictureUrl=data.hasAvatar?'/api/account/profile/avatar?v='+encodeURIComponent(data.updatedAt||''):'';
  showProfilePicture(savedPictureUrl,data.hasAvatar);
  for(const id of ['name','mobileStaffName']) prefEl(id).textContent=data.fullName;
  for(const id of ['role','mobileStaffRole']) prefEl(id).textContent=data.designation;
  prefEl('staffInitials').hidden=Boolean(savedPictureUrl);
  const header=prefEl('staffHeaderImage');
  header.hidden=!savedPictureUrl;
  if(savedPictureUrl) header.src=savedPictureUrl; else header.removeAttribute('src');
  prefEl('workspaceWelcome').textContent='Welcome back, '+data.fullName;
  current.full_name=data.fullName;
  current.job_title=data.designation;
  current.groups=data.groups;
  prefEl('workspaceGroups').replaceChildren(...(data.groups.length?data.groups:['No group assigned']).map(group=>{
    const chip=document.createElement('span');
    chip.textContent=group;
    return chip;
  }));
}
async function loadStaffProfile() {
  if (!current || document.hidden || profileLoading || profileEditing) return;
  profileLoading=true;
  try {
    renderSavedStaffProfile(await request('profile'));
    prefEl('editProfileButton').disabled=false;
  } catch(error) {profileStatus.textContent=error.message;}
  finally {profileLoading=false;}
}
setInterval(loadStaffProfile,30000);
document.addEventListener('visibilitychange',loadStaffProfile);
function setProfileEditing(editing) {
  profileEditing=editing;
  for(const field of profileFields) field.readOnly=!editing;
  prefEl('editProfileButton').hidden=editing;
  prefEl('profileEditActions').hidden=prefEl('profilePictureActions').hidden=!editing;
}
function clearDraftPicture() {
  pictureGeneration++;
  pictureLoading=false;
  if(draftUrl) URL.revokeObjectURL(draftUrl);
  draftUrl=draftPicture=undefined;
  prefEl('saveProfile').disabled=profileBusy;
}
prefEl('editProfileButton').onclick=()=>{
  photoAction='keep';
  profileStatus.textContent='';
  setProfileEditing(true);
  profileFields[0].focus();
};
prefEl('cancelProfileEdit').onclick=()=>{
  clearDraftPicture();
  for(const field of profileFields) field.value=savedStaffProfile[field.name]||'';
  showProfilePicture(savedPictureUrl,savedStaffProfile.hasAvatar);
  setProfileEditing(false);
  profileStatus.textContent='Unsaved changes discarded.';
  prefEl('editProfileButton').focus();
};
prefEl('changeProfilePicture').onclick=()=>prefEl('profilePictureInput').click();
prefEl('removeProfilePicture').onclick=()=>{
  clearDraftPicture();
  photoAction='remove';
  showProfilePicture('', false);
};
prefEl('profilePictureInput').onchange=async event=>{
  const file=event.target.files[0];
  event.target.value='';
  if(!file) return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024) {
    profileStatus.textContent='Choose a JPEG, PNG or WebP image up to 8 MB.';
    return;
  }
  const generation=++pictureGeneration;
  pictureLoading=true;
  prefEl('saveProfile').disabled=true;
  const source=URL.createObjectURL(file);
  try {
    const image=new Image();
    image.src=source;
    await image.decode();
    const side=Math.min(image.naturalWidth,image.naturalHeight);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=384;
    const context=canvas.getContext('2d');
    context.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,0,0,384,384);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.86));
    if(!blob) throw Error('Could not prepare the picture.');
    if(!profileEditing||generation!==pictureGeneration) return;
    clearDraftPicture();
    draftPicture=blob;
    draftUrl=URL.createObjectURL(blob);
    photoAction='replace';
    showProfilePicture(draftUrl,true);
    profileStatus.textContent='';
  } catch(error) {
    if(generation===pictureGeneration) profileStatus.textContent='The picture could not be opened.';
  } finally {
    URL.revokeObjectURL(source);
    if(generation===pictureGeneration) {pictureLoading=false;prefEl('saveProfile').disabled=profileBusy;}
  }
};
profileForm.onsubmit=async event=>{
  event.preventDefault();
  if(!profileEditing||profileBusy||pictureLoading) return;
  const data=new FormData(profileForm);
  data.set('photo',photoAction);
  if(photoAction==='replace')data.set('avatar',draftPicture,'profile.jpg');
  profileBusy=true;
  const actions=['saveProfile','cancelProfileEdit','changeProfilePicture','removeProfilePicture'].map(prefEl);
  actions.forEach(button=>{button.disabled=true;});
  try {
    const response=await fetch('/api/account/profile',{method:'POST',body:data});
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(result.error||'Could not save your profile.');
    renderSavedStaffProfile(result);
    clearDraftPicture();
    setProfileEditing(false);
    profileStatus.textContent='Profile changes saved.';
  } catch(error) {profileStatus.textContent=error.message;}
  finally {profileBusy=false;actions.forEach(button=>{button.disabled=false;});}
};
const changePasswordFields=['currentStaffPassword','newStaffPassword','confirmStaffPassword'];
const changePasswordFeedback=credentialFeedback(changePasswordFields,prefEl('staffPasswordStatus'));
prefEl('newStaffPassword').addEventListener('input',()=>changePasswordFeedback.clearMatchingError('confirmStaffPassword','New passwords do not match.'));
prefEl('staffPasswordForm').onsubmit=async event=>{
  event.preventDefault();
  const button=event.submitter;
  if(button.disabled)return;
  const [current,password,confirmation]=changePasswordFields.map(id=>prefEl(id).value);
  const errors={};
  if(!current)errors.currentStaffPassword='Enter your current password.';
  else if(credentialBytes(current)>1024)errors.currentStaffPassword='Enter a valid current password.';
  if(!password)errors.newStaffPassword='Enter a new password.';
  else if(password.length<12)errors.newStaffPassword='Use at least 12 characters.';
  else if(credentialBytes(password)>1024)errors.newStaffPassword='Enter a shorter password.';
  if(!confirmation)errors.confirmStaffPassword='Confirm your new password.';
  else if(password!==confirmation)errors.confirmStaffPassword='New passwords do not match.';
  changePasswordFeedback.setStatus('');
  changePasswordFeedback.showErrors(errors);
  if(Object.keys(errors).length)return;
  button.disabled=true;
  try {
    await request('profile/password',{current,password});
    event.target.reset();
    changePasswordFeedback.setStatus('Password updated. Other sessions have been signed out.');
  }catch(error){
    if(error.status===400&&error.message==='Current password is incorrect'&&prefEl('currentStaffPassword').value===current)
      changePasswordFeedback.showErrors({currentStaffPassword:'Current password is incorrect.'});
    else if(error.status===400&&error.message==='Choose a different password'&&prefEl('newStaffPassword').value===password)
      changePasswordFeedback.showErrors({newStaffPassword:'Choose a password different from your current password.'});
    else changePasswordFeedback.setStatus(error.message,true);
  }finally{button.disabled=false;}
};
`
