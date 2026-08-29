export function createBrowserFrame({ title = '预览' } = {}) {
  const wrapper = document.createElement('div');
  wrapper.style.cssText = `
    display: inline-block;
    background: #fff;
    border-radius: 10px;
    overflow: hidden;
    box-shadow: 0 30px 80px rgba(0,0,0,0.25), 0 0 0 0.5px rgba(0,0,0,0.12);
    width: 100%;
  `;

  wrapper.innerHTML = `
    <div id="browser-content" style="position:relative;overflow:auto;background:#fff;"></div>
  `;

  return {
    wrapper,
    contentSlot: wrapper.querySelector('#browser-content')
  };
}
