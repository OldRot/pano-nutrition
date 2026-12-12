(function () {
        let deferredInstallPrompt = null;
        window.addEventListener('beforeinstallprompt', function (e) {
          e.preventDefault();
          deferredInstallPrompt = e;
          var isStandalone = window.matchMedia('(display-mode: standalone)').matches;
          if (isStandalone) return;
          try { if (localStorage.getItem('pano-install-dismissed')) return; } catch (err) {}
          setTimeout(showInstallBanner, 2500);
        });

        function showInstallBanner() {
          if (!deferredInstallPrompt || document.getElementById('android-install-banner')) return;
          var banner = document.createElement('div');
          banner.id = 'android-install-banner';
          banner.innerHTML =
            '<div style="display:flex;align-items:flex-start;gap:12px;flex:1;">' +
              '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>' +
              '<div><strong style="display:block;font-size:15px;font-weight:700;margin-bottom:2px;font-family:\'Inter\',system-ui,sans-serif;">Pano\'yu yükle</strong>' +
              '<span style="font-size:12px;opacity:0.85;line-height:1.4;">Uygulamayı cihazına kur; çevrimdışı da açılır.</span></div>' +
            '</div>' +
            '<button id="pano-install-accept" style="background:#e2643c;border:none;color:#fff;font-weight:700;font-size:13px;padding:9px 16px;border-radius:10px;cursor:pointer;font-family:\'Inter\',system-ui,sans-serif;flex-shrink:0;">Yükle</button>' +
            '<button id="pano-install-close" aria-label="Kapat" style="background:none;border:none;color:#f3efe5;font-size:24px;cursor:pointer;padding:0;line-height:1;opacity:0.7;flex-shrink:0;">&times;</button>';
          banner.style.cssText = 'position:fixed;bottom:90px;left:50%;transform:translateX(-50%);z-index:1000;background:#173c35;color:#f3efe5;border-radius:16px;padding:16px 20px;box-shadow:0 12px 40px rgba(23,60,53,0.3);display:flex;align-items:center;justify-content:space-between;gap:14px;max-width:90vw;width:360px;font-family:\'Inter\',system-ui,sans-serif;animation:panoInstallUp .3s ease-out;';
          var style = document.createElement('style');
          style.textContent = '@keyframes panoInstallUp { from { opacity: 0; transform: translateX(-50%) translateY(20px); } to { opacity: 1; transform: translateX(-50%) translateY(0); } }';
          document.head.appendChild(style);
          document.body.appendChild(banner);
          function dismiss(store) {
            if (store) { try { localStorage.setItem('pano-install-dismissed', 'true'); } catch (err) {} }
            banner.remove();
          }
          document.getElementById('pano-install-close').addEventListener('click', function () { dismiss(true); });
          document.getElementById('pano-install-accept').addEventListener('click', async function () {
            if (!deferredInstallPrompt) return dismiss(false);
            deferredInstallPrompt.prompt();
            try { await deferredInstallPrompt.userChoice; } catch (err) {}
            deferredInstallPrompt = null;
            dismiss(true);
          });
        }
      })();
