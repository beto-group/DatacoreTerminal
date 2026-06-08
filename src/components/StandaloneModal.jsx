const { useEffect } = dc;

function StandaloneModal({ children, onClose }) {
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    const styles = {
        overlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0, 0, 0, 0.7)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' },
        content: { backgroundColor: 'var(--background-secondary)', padding: '24px', borderRadius: '8px', minWidth: '500px', maxWidth: '80vw', boxShadow: '0 5px 15px rgba(0,0,0,0.5)', border: '1px solid var(--background-modifier-border)' }
    };

    return (
        <div style={styles.overlay} onClick={onClose}>
            <div style={styles.content} onClick={(e) => e.stopPropagation()}>
                {children}
            </div>
        </div>
    );
}

return { StandaloneModal };
