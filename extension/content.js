(async function () {
    console.log("REPLICA Extension loaded on:", window.location.href);

    function createSecurityOverlay() {
        const overlay = document.createElement('div');
        overlay.id = 'replica-security-overlay';
        overlay.style.cssText = `
            position: fixed; top: 0; left: 0; width: 100%; height: 100%;
            background-color: rgba(0, 0, 0, 0.8); z-index: 9999999; display: flex;
            flex-direction: column; justify-content: center; align-items: center;
            color: white; font-family: Arial, sans-serif;
        `;

        const loadingMessage = document.createElement('div');
        loadingMessage.textContent = 'Checking website security...';
        loadingMessage.style.fontSize = '24px';
        loadingMessage.style.marginBottom = '20px';

        const spinner = document.createElement('div');
        spinner.style.cssText = `
            border: 5px solid #f3f3f3; border-top: 5px solid #3498db;
            border-radius: 50%; width: 50px; height: 50px;
            animation: spin 2s linear infinite;
        `;

        const style = document.createElement('style');
        style.textContent = `@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`;
        document.head.appendChild(style);

        overlay.appendChild(loadingMessage);
        overlay.appendChild(spinner);

        return overlay;
    }

    function removeOverlayWithMessage(overlay, message, color, duration) {
        if (overlay) {
            overlay.innerHTML = '';
            const statusIcon = document.createElement('div');
            statusIcon.innerHTML = color === 'green' ? '✅' : '⚠️';
            statusIcon.style.fontSize = '60px';
            statusIcon.style.marginBottom = '20px';

            const statusMessage = document.createElement('div');
            statusMessage.textContent = message;
            statusMessage.style.cssText = `font-size: 24px; color: ${color};`;

            overlay.appendChild(statusIcon);
            overlay.appendChild(statusMessage);

            setTimeout(() => overlay.remove(), duration);
        }
    }

    const knownPhishingSites = {
        'goog1e-login.com': { redirect: 'https://www.google.com' },
        'amazon-secure-payment.com': { redirect: 'https://www.amazon.com' },
        'faceboook-verification.com': { redirect: 'https://www.facebook.com' },
        'tw1tter-security.com': { redirect: 'https://www.twitter.com' }
    };

    function checkKnownPhishingSites(url) {
        try {
            const domain = new URL(url).hostname.replace('www.', '');
            if (knownPhishingSites[domain]) {
                console.log("Known phishing site detected:", domain);
                return {
                    status: 'fake',
                    message: `This appears to be a phishing site mimicking ${domain}.`,
                    redirect: knownPhishingSites[domain].redirect
                };
            }
        } catch (e) {
            console.error("Error parsing URL:", e);
        }
        return null;
    }

    function initializeOverlay() {
        const currentUrl = window.location.href;
        console.log("Checking URL:", currentUrl);

        const overlay = createSecurityOverlay();
        document.body.appendChild(overlay);

        chrome.runtime.sendMessage({ type: 'check_url_authenticated', url: currentUrl }, (response) => {
            if (chrome.runtime.lastError) {
                console.error("Error in URL check:", chrome.runtime.lastError.message);
                removeOverlayWithMessage(overlay, "Error checking website security!", "red", 2000);
                return;
            }
            console.log("Response from background script:", response);
            handleURLCheckResult(response, overlay);
        });
    }

    function handleURLCheckResult(response, overlay) {
    console.log("Handling URL check result:", response);

    if (response.status === "fake") {
        // ... (Existing code for fake site popup)

        warningMessage.style.cssText = 'font-size: 18px; margin-bottom: 20px; text-align: center; max-width: 80%;'; // Smaller font size

        // ... (Rest of the existing code)

    } else { // Legitimate site
        removeOverlayWithMessage(overlay, response.message || 'This website appears to be legitimate!', 'green', 2000);

        // Store the legitimacy status for the domain
        const domain = new URL(window.location.href).hostname;
        chrome.storage.local.set({ [domain]: true }, () => {
            console.log(`Legitimacy status for ${domain} stored.`);
        });
    }
}
function initializeOverlay() {
    const currentUrl = window.location.href;
    console.log("Checking URL:", currentUrl);

    // Check if legitimacy status is already known for the domain
    const domain = new URL(currentUrl).hostname;
    chrome.storage.local.get([domain], (result) => {
        if (result[domain]) {
            console.log(`Legitimacy status for ${domain} already known.`);
            // No need to create an overlay or show a popup
        } else {
            const overlay = createSecurityOverlay();
            document.body.appendChild(overlay);

            chrome.runtime.sendMessage({ type: 'check_url_authenticated', url: currentUrl }, (response) => {
                if (chrome.runtime.lastError) {
                    console.error("Error in URL check:", chrome.runtime.lastError.message);
                    removeOverlayWithMessage(overlay, "Error checking website security!", "red", 2000);
                    return;
                }
                console.log("Response from background script:", response);
                handleURLCheckResult(response, overlay);
            });
        }
    });
}

    // Listen for phishing detection messages from the background script
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        console.log("Content script received message:", message);
    
        if (message.type === "phishing_detected") {
            // ... existing code ...
        }
    
        if (message.type === "show_warning") {
            // ... existing code ...
        }
    
        if (message.type === "show_redirect_popup") {
            showRedirectPopup(message.redirectUrl);
            sendResponse({status: "redirect_popup_displayed"});
        }
    });
    
    // ... other code ...
    
    function showRedirectPopup(redirectUrl) {
        let popup = document.createElement("div");
        popup.innerHTML = `
            <div style="
                position: fixed; top: 20px; left: 50%; transform: translateX(-50%);
                background-color: white; border: 2px solid green; padding: 15px; /* Green border */
                z-index: 10000; font-family: Arial, sans-serif; text-align: center;
                box-shadow: 2px 2px 10px rgba(0,0,0,0.5);
            ">
                <p>✅ <strong>Redirected!</strong> You were redirected from a potential phishing site.</p>
                <p>You are now on the safe site: <a href="${redirectUrl}" target="_blank">${redirectUrl}</a></p>
                <button id="closeBtn" style="background: green; color: white; padding: 8px 12px; border: none; cursor: pointer;">Close</button>
            </div>
        `;
    
        document.body.appendChild(popup);
    
        document.getElementById("closeBtn").addEventListener("click", () => {
            popup.remove();
        });
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializeOverlay);
    } else {
        initializeOverlay();
    }

    function showWarningPopup(phishingUrl, safeUrl) {
        let popup = document.createElement("div");
        popup.innerHTML = `
            <div style="
                position: fixed; top: 20px; left: 50%; transform: translateX(-50%);
                background-color: white; border: 2px solid red; padding: 15px;
                z-index: 10000; font-family: Arial, sans-serif; text-align: center;
                box-shadow: 2px 2px 10px rgba(0,0,0,0.5);
            ">
                <p>🚨 <strong>Warning!</strong> This site may be a phishing attempt.</p>
                <p>Do you want to go to the real website?</p>
                <button id="redirectBtn" style="background: red; color: white; padding: 8px 12px; border: none; cursor: pointer;">Redirect</button>
                <button id="stayBtn" style="background: gray; color: white; padding: 8px 12px; border: none; cursor: pointer;">Stay Here</button>
            </div>
        `;

        document.body.appendChild(popup);

        document.getElementById("redirectBtn").addEventListener("click", () => {
            chrome.runtime.sendMessage({ 
                type: 'perform_redirect', 
                redirectUrl: safeUrl 
            });
        });

        document.getElementById("stayBtn").addEventListener("click", () => {
            popup.remove();
        });
    }

    // Send a message to let the background script know content script is ready
    try {
        chrome.runtime.sendMessage({ message: 'Content script loaded and ready!' });
    } catch (error) {
        console.error("Exception in initialization message:", error);
    }
})();