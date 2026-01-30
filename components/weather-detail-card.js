class WeatherDetailCard extends HTMLElement {
    static get observedAttributes() {
        return ['icon', 'label', 'value', 'unit'];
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
        const icon = this.getAttribute('icon') || 'activity';
        const label = this.getAttribute('label') || 'Label';
        const value = this.getAttribute('value') || '--';
        const unit = this.getAttribute('unit') || '';

        this.shadowRoot.innerHTML = `
            <style>
                :host {
                    display: block;
                }
                .card {
                    background: rgba(255, 255, 255, 0.5);
                    backdrop-filter: blur(10px);
                    border: 1px solid rgba(226, 232, 240, 0.8);
                    border-radius: 1rem;
                    padding: 1.5rem;
                    transition: all 0.3s ease;
                }
                .card:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1);
                    background: rgba(255, 255, 255, 0.8);
                }
                @media (prefers-color-scheme: dark) {
                    .card {
                        background: rgba(30, 41, 59, 0.5);
                        border-color: rgba(51, 65, 85, 0.8);
                    }
                    .card:hover {
                        background: rgba(30, 41, 59, 0.8);
                    }
                    .label { color: #94a3b8; }
                    .value { color: #f1f5f9; }
                }
                .icon-wrapper {
                    width: 40px;
                    height: 40px;
                    border-radius: 12px;
                    background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: white;
                    margin-bottom: 0.75rem;
                }
                .label {
                    font-size: 0.875rem;
                    color: #64748b;
                    font-weight: 500;
                    margin-bottom: 0.25rem;
                }
                .value {
                    font-size: 1.5rem;
                    font-weight: 700;
                    color: #0f172a;
                    line-height: 1;
                }
                .unit {
                    font-size: 0.875rem;
                    color: #94a3b8;
                    font-weight: 400;
                    margin-left: 0.25rem;
                }
            </style>
            <div class="card">
                <div class="icon-wrapper">
                    <i data-feather="${icon}" style="width: 20px; height: 20px;"></i>
                </div>
                <div class="label">${label}</div>
                <div>
                    <span class="value">${value}</span>
                    <span class="unit">${unit}</span>
                </div>
            </div>
        `;
        
        // Initialize feather icons in shadow DOM
        if (window.feather) {
            feather.replace({ context: this.shadowRoot });
        }
    }
}

customElements.define('weather-detail-card', WeatherDetailCard);