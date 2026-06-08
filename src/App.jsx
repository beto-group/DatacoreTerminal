const { useState, useEffect, useRef, useCallback } = dc;
const { spawn } = require('child_process');
const os = require('os');
const path = require('path');

function ProcessManager_Standalone(props) {
    const { domUtils: { findNearestAncestorWithClass, findDirectChildByClass }, folderPath } = props;
    const vaultPath = dc.app.vault.adapter.getBasePath();
    const uniqueWrapperClass = "ttyd-wrapper-" + useRef(Math.random().toString(36).substr(2, 9)).current;
    const containerRef = useRef(null);
    const stateRefs = useRef({}).current;

    const [port, setPort] = useState(null);
    const [error, setError] = useState(null);
    const ttydProcessRef = useRef(null);

    const getUserShell = () => (process.env.SHELL || (os.platform() === 'win32' ? 'powershell.exe' : '/bin/sh'));

    useEffect(() => {
        const FULLTAB_ID = 'fulltab-503-datacoreterminal';
        let styleEl = document.getElementById(FULLTAB_ID);
        if (!styleEl) {
            styleEl = document.createElement('style');
            styleEl.id = FULLTAB_ID;
            styleEl.innerHTML = `
                body > .app-container .status-bar,
                .status-bar, .inline-title, .view-footer,
                .workspace-leaf-content-footer, .mod-footer,
                .embedded-backlinks { display: none !important; }
                .workspace-leaf-content { padding: 0 !important; margin: 0 !important; }
                .markdown-preview-view, .markdown-preview-section { padding: 0 !important; max-width: 100% !important; }
                .markdown-preview-sizer { padding: 0 !important; margin: 0 !important; min-height: unset !important; }
            `;
            document.head.appendChild(styleEl);
        }
        return () => {
            const el = document.getElementById(FULLTAB_ID);
            if (el) el.remove();
        };
    }, []);

    useEffect(() => {
        // Spawn ttyd on a random port (0)
        // -W makes it writable, -p 0 is random port, -w sets cwd
        const shell = getUserShell();
        const shellArgs = [];
        if (shell.endsWith('zsh') || shell.endsWith('bash')) {
            shellArgs.push('-l');
        }
        const absoluteFolderPath = path.isAbsolute(folderPath) ? folderPath : path.join(vaultPath, folderPath);
        const ttydPath = path.join(absoluteFolderPath, 'bin', 'ttyd');
        const ttydArgs = ['-p', '0', '-W', '-w', vaultPath, shell, ...shellArgs];
        
        const child = spawn(ttydPath, ttydArgs, {
            detached: true,
            stdio: ['ignore', 'pipe', 'pipe'],
            env: { ...process.env, TERM: 'xterm-256color' }
        });
        
        ttydProcessRef.current = child;

        // ttyd logs to stderr usually
        child.stderr.on('data', (data) => {
            const output = data.toString();
            
            // Extract port. Example log: "Listening on port: 53235" or "listening on port 53412"
            const match = output.match(/listening on port:? (\d+)/i);
            if (match && match[1]) {
                setPort(parseInt(match[1]));
            }
            
            // If port 0 fails or another error occurs
            if (output.toLowerCase().includes('error') && !port) {
                setError(output);
            }
        });

        child.on('error', (err) => {
            console.error("ttyd spawn error:", err);
            setError(`Failed to start ttyd: ${err.message}. Is it installed and in your PATH?`);
        });

        child.on('exit', (code) => {
            if (code !== 0 && !port) {
                setError(`ttyd exited unexpectedly with code ${code}`);
            }
        });

        return () => {
            if (ttydProcessRef.current && ttydProcessRef.current.pid) {
                try {
                    process.kill(-ttydProcessRef.current.pid, 'SIGTERM');
                    setTimeout(() => {
                        try { process.kill(-ttydProcessRef.current.pid, 'SIGKILL'); } catch(e) {}
                    }, 500);
                } catch(e) {
                    // fallback if negative pid fails (e.g. windows)
                    try { process.kill(ttydProcessRef.current.pid, 'SIGKILL'); } catch(e2) {}
                }
            }
        };
    }, [vaultPath]);

    // --- Full-Tab Mode Effect ---
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;
        
        // Always full tab for ttyd
        if (!container.parentNode) {
            return;
        }
        
        const targetPaneContent = findNearestAncestorWithClass(container, 'workspace-leaf-content');
        if (!targetPaneContent) return;
        
        const contentWrapper = findDirectChildByClass(targetPaneContent, 'view-content') || targetPaneContent;
        stateRefs.originalParent = container.parentNode;
        stateRefs.placeholder = document.createElement('div');
        stateRefs.placeholder.style.display = 'none';
        container.parentNode.insertBefore(stateRefs.placeholder, container);
        
        const computedParentPosition = window.getComputedStyle(contentWrapper).position;
        stateRefs.parentPositionInfo = {
            element: contentWrapper,
            originalInlinePosition: contentWrapper.style.position
        };
        
        if (computedParentPosition === 'static') {
            contentWrapper.style.position = "relative";
        }
        
        contentWrapper.appendChild(container);
        Object.assign(container.style, {
            position: "absolute",
            top: "0px",
            left: "0px",
            width: "100%",
            height: "100%",
            zIndex: "9998",
            overflow: "hidden",
            backgroundColor: "var(--background-primary)"
        });
        
        return () => {
            if (!stateRefs.originalParent) return;
            if (stateRefs.placeholder?.parentNode) {
                stateRefs.placeholder.parentNode.replaceChild(container, stateRefs.placeholder);
            } else {
                stateRefs.originalParent.appendChild(container);
            }
            if (stateRefs.parentPositionInfo?.element) {
                stateRefs.parentPositionInfo.element.style.position = stateRefs.parentPositionInfo.originalInlinePosition || '';
            }
            container.removeAttribute("style");
            Object.keys(stateRefs).forEach(key => stateRefs[key] = null);
        };
    }, []);

    const styles = {
        container: {
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: 'var(--background-primary)'
        },
        iframe: {
            flex: 1,
            width: '100%',
            height: '100%',
            border: 'none',
            backgroundColor: 'transparent' // Let ttyd handle background
        },
        loading: {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            color: 'var(--text-muted)',
            fontFamily: 'monospace',
            flexDirection: 'column',
            gap: '12px'
        },
        error: {
            color: '#FF5555',
            padding: '20px',
            fontFamily: 'monospace',
            border: '1px solid #FF5555',
            margin: '20px',
            borderRadius: '8px',
            backgroundColor: 'rgba(255, 85, 85, 0.1)'
        }
    };

    return (
        <div ref={containerRef} className={uniqueWrapperClass} style={styles.container}>
            {error ? (
                <div style={styles.error}>
                    <h3>Terminal Error</h3>
                    <p>{error}</p>
                </div>
            ) : port ? (
                <iframe 
                    src={`http://127.0.0.1:${port}`} 
                    style={styles.iframe}
                    title="ttyd terminal"
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                />
            ) : (
                <div style={styles.loading}>
                    <dc.Icon icon="loader" style={{ animation: 'spin 1s linear infinite', fontSize: '24px' }} />
                    <p>Starting ttyd server...</p>
                    <style>{`@keyframes spin { 100% { transform: rotate(360deg); } }`}</style>
                </div>
            )}
        </div>
    );
}

return { ProcessManager_Standalone };
