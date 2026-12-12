// Measured with designlang: https://designlang.app
/** @type {import('tailwindcss').Config} */
export default {
  theme: {
    extend: {
    colors: {
        'neutral-50': '#000000',
        'neutral-100': '#eeeeee',
        background: '#eeeeee',
        foreground: '#000000'
    },
    fontSize: {
        '14': [
            '14px',
            {
                lineHeight: '22.4px'
            }
        ],
        '16': [
            '16px',
            {
                lineHeight: 'normal'
            }
        ]
    },
    spacing: {
        '7': '14px',
        '8': '16px',
        '16': '32px',
        '93': '186px',
        '100': '200px',
        '200': '400px'
    },
    container: {
        center: true,
        padding: '32px'
    },
    maxWidth: {
        container: '416px'
    }
},
  },
};
