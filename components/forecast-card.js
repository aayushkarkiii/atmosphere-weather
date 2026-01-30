class ForecastCard extends HTMLElement {
    static get observedAttributes() {
        return ['day', 'icon', 'high', 'low', 'desc'];
    }

    constructor() {
        super();
        this.attachShadow({ mode: 'open' });
    }

    connectedCallback() {
        this.render();
    }

    attributeChangedCallback() {
        this.render();
    }

    render() {
        const day = this.getAttribute('day') || 'Day';
        const icon = this.getAttribute('icon') || 'sun';
        const high = this.getAttribute('high') || '--';
        const low = this.getAttribute('low') || '--';
        const desc = this.getAttribute('desc') || '';

        this.shadowRoot.innerHTML = `
            <style>
                :host {
                    display: block;
                }
                .card {
                    background: rgba(255, 255, 255, 0.4);
                    backdrop-filter: blur(10px);
                    border: 1px solid rgba(226, 232, 240, 0.6);
                    border-radius: 1rem;
                    padding: 1.25rem;
                    text-align: center;
                    transition: all 0.3s ease;
                    cursor: pointer;
                }
                .card:hover {
                    transform: translateY(-4px);
                    background: rgba(255, 255, 255, 0.8);
                    box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
                    border-color: rgba(59, 130, 246, 0.3);
                }
                @media (prefers-color-scheme: dark) {
                    .card {
                        background: rgba(30, 41, 59, 0.4);
                        border-color: rgba(51, 65, 85, 0.6);
                    }
                    .card:hover {
                        background: rgba(30, 41, 59, 0.8);
                        border-color: rgba(59, 130, 246, 0.5);
                    }
                    .day { color: #f1f5f9; }
                    .desc { color: #94a3b8; }
                    .high { color: #fbbf24; }
                    .low { color: #94a3b8; }
                }
                .day {
                    font-size: 0.875rem;
                    font-weight: 600;
                    color: #334155;
                    margin-bottom: 0.75rem;
                    text-transform: uppercase;
                    letter-spacing: 0.05em;
                }
                .icon-wrapper {
                    width: 48px;
                    height: 48px;
                    margin: 0 auto 0.75rem;
                    color: #3b82f6;
                }
                .desc {
                    font-size: 0.75rem;
                    color: #64748b;
                    margin-bottom: 0.75rem;
                    line-height: 1.2;
                    min-height: 2.5em;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                .temps {
                    display: flex;
                    justify-content: center;
                    gap: 0.75rem;
                    align-items: center;
                }
                .high {
                    font-size: 1.125rem;
                    font-weight: 700;
                    color: #f59e0b;
                }
                .low {
                    font-size: 1.125rem;
                    font-weight: 600;
                    color: #64748b;
                }
                .divider {
                    width: 1px;
                    height: 1rem;
                    background: #cbd5e1;
                }
            </style>
            <div class="card">
                <div class="day">${day}</div>
                <div class="icon-wrapper">
                    <i data-feather="${icon}" style="width: 100%; height: 100%;"></i>
                </div>
                <div class="desc">${desc}</div>
                <div class="temps">
                    <span class="high">${high}°</span>
                    <div class="divider"></div>
                    <span class="low">${low}°</span>
                </div>
            </div>
        `;
        
        if (window.feather) {
            feather.replace({ context: this.shadowRoot });
        }
    }
}

customElements.define('forecast-card', ForecastCard);