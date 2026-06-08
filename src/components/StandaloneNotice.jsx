function StandaloneNotice({ text, visible }) {
    const styles = {
        notice: {
            position: 'fixed', bottom: '30px', left: '50%', transform: 'translateX(-50%)',
            backgroundColor: 'var(--background-primary)', color: 'var(--text-normal)',
            padding: '12px 24px', borderRadius: '6px', zIndex: 10000,
            opacity: visible ? 1 : 0, transition: 'opacity 0.3s ease-in-out',
            pointerEvents: visible ? 'auto' : 'none', boxShadow: '0 4px 10px rgba(0,0,0,0.3)',
            border: '1px solid var(--background-modifier-border)',
        }
    };
    return <div style={styles.notice}>{text}</div>;
}

return { StandaloneNotice };
