// options.js - Script for the extension options page

document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('loginForm');
    const logoutButton = document.getElementById('logoutButton');
    const enableToggle = document.getElementById('enableToggle');
    const statusMessage = document.getElementById('statusMessage');
    const userInfoElement = document.getElementById('userInfo');
    
    let serverUrl = 'http://localhost:5000';
    
    // Load saved server URL and token
    chrome.storage.sync.get(['serverUrl', 'token'], function(items) {
        if (items.serverUrl) {
            serverUrl = items.serverUrl;
            document.getElementById('serverUrl').value = serverUrl;
        }
        
        // Check if user is already logged in
        if (items.token) {
            checkUserStatus(items.token);
        } else {
            showLoginForm();
        }
    });
    
    // Save server URL when changed
    document.getElementById('serverUrl').addEventListener('change', function() {
        serverUrl = this.value;
        chrome.storage.sync.set({ serverUrl: serverUrl });
    });
    
    // Login form submission
    loginForm.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        
        statusMessage.textContent = 'Logging in...';
        statusMessage.className = 'info';
        
        fetch(`${serverUrl}/token`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password })
        })
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                throw new Error(data.error);
            }
            
            // Save token
            chrome.storage.sync.set({ token: data.token });
            
            // Update UI with user info
            updateUserInfo(data.user);
            
            // Set enable toggle based on user preference
            enableToggle.checked = data.user.enable;
            
            // Show success message
            statusMessage.textContent = 'Logged in successfully!';
            statusMessage.className = 'success';
            
            // Hide login form, show user info
            showUserPanel();
            
            // Update extension status
            chrome.runtime.sendMessage({ action: 'checkStatus' });
        })
        .catch(error => {
            statusMessage.textContent = `Login failed: ${error.message}`;
            statusMessage.className = 'error';
        });
    });
    
    // Enable toggle change
    enableToggle.addEventListener('change', function() {
        const enabled = this.checked;
        
        statusMessage.textContent = 'Updating settings...';
        statusMessage.className = 'info';
        
        chrome.storage.sync.get(['token'], function(items) {
            if (!items.token) {
                statusMessage.textContent = 'Not logged in. Please log in first.';
                statusMessage.className = 'error';
                return;
            }
            
            // Get user email from current logged in user
            chrome.runtime.sendMessage({ action: 'getStatus' }, function(response) {
                const email = response.user?.email;
                
                if (!email) {
                    statusMessage.textContent = 'Could not determine user. Please log in again.';
                    statusMessage.className = 'error';
                    return;
                }
                
                // Update enable setting on server
                fetch(`${serverUrl}/enable`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${items.token}`
                    },
                    body: JSON.stringify({ email, enable: enabled })
                })
                .then(response => response.json())
                .then(data => {
                    if (data.error) {
                        throw new Error(data.error);
                    }
                    
                    statusMessage.textContent = `URL checking is now ${enabled ? 'enabled' : 'disabled'}.`;
                    statusMessage.className = 'success';
                    
                    // Update extension status
                    chrome.runtime.sendMessage({ action: 'checkStatus' });
                })
                .catch(error => {
                    statusMessage.textContent = `Failed to update settings: ${error.message}`;
                    statusMessage.className = 'error';
                    
                    // Revert toggle if there was an error
                    enableToggle.checked = !enabled;
                });
            });
        });
    });
    
    // Logout button
    logoutButton.addEventListener('click', function() {
        chrome.storage.sync.remove('token', function() {
            showLoginForm();
            statusMessage.textContent = 'Logged out successfully.';
            statusMessage.className = 'success';
            
            // Update extension status
            chrome.runtime.sendMessage({ action: 'checkStatus' });
        });
    });
    
    // Check user status with token
    function checkUserStatus(token) {
        fetch(`${serverUrl}/user`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        })
        .then(response => response.json())
        .then(data => {
            if (data.user) {
                updateUserInfo(data.user);
                enableToggle.checked = data.user.enable;
                showUserPanel();
            } else {
                showLoginForm();
            }
        })
        .catch(error => {
            console.error('Error checking user status:', error);
            showLoginForm();
        });
    }
    
    // Update UI with user info
    function updateUserInfo(user) {
        userInfoElement.innerHTML = `
            <p><strong>Username:</strong> ${user.username}</p>
            <p><strong>Email:</strong> ${user.email}</p>
        `;
    }
    
    // Show login form
    function showLoginForm() {
        document.getElementById('loginPanel').style.display = 'block';
        document.getElementById('userPanel').style.display = 'none';
    }
    
    // Show user panel
    function showUserPanel() {
        document.getElementById('loginPanel').style.display = 'none';
        document.getElementById('userPanel').style.display = 'block';
    }
});