/**
 * Centralized resilient locator definitions for Google Flow web UI.
 * Keeping selectors isolated here makes maintenance straightforward when Google updates the Flow UI.
 */
export const FLOW_SELECTORS = {
  signInHints: [
    'a:has-text("Sign in")',
    'button:has-text("Sign in")',
    'a:has-text("Đăng nhập")',
    'button:has-text("Đăng nhập")',
    'input[type="email"]',
    'form[action*="accounts.google.com"]',
  ],
  promptInput: [
    'textarea[placeholder*="prompt" i]',
    'textarea[placeholder*="describe" i]',
    'textarea[placeholder*="mô tả" i]',
    'textarea[placeholder*="nhập" i]',
    'div[contenteditable="true"][role="textbox"]',
    'textarea',
  ],
  modeImageButton: [
    'button[role="tab"]:has-text("Image")',
    'button:has-text("Images")',
    'button:has-text("Create image")',
    'button[role="tab"]:has-text("Hình ảnh")',
    'button:has-text("Tạo hình ảnh")',
  ],
  modeVideoButton: [
    'button[role="tab"]:has-text("Video")',
    'button:has-text("Videos")',
    'button:has-text("Text to Video")',
    'button:has-text("Frames to Video")',
    'button:has-text("Tạo video")',
  ],
  addIngredientsButton: [
    'button[aria-label="Add ingredients to the prompt box"]',
    'button[aria-label*="Add ingredients" i]',
    'button[aria-label="Add media menu"]',
  ],
  uploadFromDeviceButton: [
    '.cdk-overlay-container button:has-text("Upload media")',
    '.cdk-overlay-container button:has-text("Upload")',
    '.cdk-overlay-container [role="menuitem"]:has-text("Upload")',
    '.cdk-overlay-container button:has-text("Tải lên")',
    '.cdk-overlay-container [role="menuitem"]:has-text("Tải lên")',
  ],
  fileInput: [
    'input[type="file"][accept*="image"]',
    'input[type="file"]',
  ],
  generateButton: [
    'button[aria-label="Start generation"]',
    'button[aria-label*="Start generation" i]',
    'button:has-text("Generate")',
    'button[aria-label*="Generate" i]',
    'button:has-text("Create")',
    'button:has-text("Tạo")',
    'button[aria-label*="Tạo" i]',
  ],
  creditQuoteText: [
    '[data-testid*="credit" i]',
    'text=/\\b\\d+\\s*(credits?|tín dụng)\\b/i',
  ],
  downloadButton: [
    'button[aria-label*="Download" i]',
    'button:has-text("Download")',
    'button[aria-label*="Tải xuống" i]',
    'button:has-text("Tải xuống")',
    'a[download]',
  ],
  upscaleDownloadButton: [
    'button:has-text("Upscale")',
    'button:has-text("Nâng cấp")',
    'button:has-text("2K")',
    'button:has-text("1080p")',
  ],
} as const;
