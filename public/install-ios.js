(function() {
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
        const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
        
        if (isIOS && !isStandalone && !localStorage.getItem('pano-ios-banner-dismissed')) {
          setTimeout(() => {
            const banner = document.createElement('div');
            banner.id = 'ios-install-banner';
            banner.innerHTML = `
              <div class="banner-content">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="17 8 12 3 7 8"/>
                  <line x1="12" y1="3" x2="12" y2="15"/>
                </svg>
                <div>
                  <strong>Pano'yu ana ekrana ekle</strong>
                  <span>Paylaş butonuna basıp "Ana Ekrana Ekle"yi seçin</span>
                </div>
              </div>
              <button aria-label="Kapat">&times;</button>
            `;
            banner.style.cssText = `
              position: fixed;
              bottom: 90px;
              left: 50%;
              transform: translateX(-50%);
              z-index: 1000;
              background: #173c35;
              color: #f3efe5;
              border-radius: 16px;
              padding: 16px 20px;
              box-shadow: 0 12px 40px rgba(23,60,53,0.3);
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 16px;
              max-width: 90vw;
              width: 340px;
              animation: slideUp 0.3s ease-out;
              font-family: 'Inter', system-ui, sans-serif;
            `;
            
            const style = document.createElement('style');
            style.textContent = `
              @keyframes slideUp { from { opacity: 0; transform: translateX(-50%) translateY(20px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }
              #ios-install-banner .banner-content { display: flex; align-items: flex-start; gap: 12px; flex: 1; }
              #ios-install-banner svg { flex-shrink: 0; margin-top: 2px; }
              #ios-install-banner strong { display: block; font-size: 15px; font-weight: 700; margin-bottom: 2px; font-family: 'Inter', system-ui, sans-serif; }
              #ios-install-banner span { font-size: 12px; opacity: 0.8; line-height: 1.4; }
              #ios-install-banner button { background: none; border: none; color: #f3efe5; font-size: 24px; cursor: pointer; padding: 0; line-height: 1; opacity: 0.7; }
              #ios-install-banner button:hover { opacity: 1; }
            `;
            document.head.appendChild(style);
            document.body.appendChild(banner);
            
            const closeBtn = banner.querySelector('button');
            const dismiss = () => {
              banner.style.animation = 'slideUp 0.2s ease-in reverse';
              setTimeout(() => banner.remove(), 200);
              localStorage.setItem('pano-ios-banner-dismissed', 'true');
            };
            closeBtn.addEventListener('click', dismiss);
            
            setTimeout(dismiss, 10000);
          }, 3000);
        }
      })();
