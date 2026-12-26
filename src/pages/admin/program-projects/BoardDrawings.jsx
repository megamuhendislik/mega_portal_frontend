function Spark({x, y, size = 1}) {
    return <path transform={`translate(${x} ${y}) scale(${size})`} fill="white"
        d="M0-9Q1-1 7 0Q1 1 0 9Q-1 1-7 0Q-1-1 0-9Z"/>;
}

function Rocket() {
    return <>
        <path d="M13 91c17-16 36 8 26 15s-22-10-1-18q17-6 29-3" strokeDasharray="5 6" strokeWidth="1.8"/>
        <path d="M62 62C35 59 43 90 69 78M119 82c-4 16 14 20 22 10s-3-21-9-14q-5 7 8 12t28-6"
            stroke="#5599ee" strokeWidth="1.6" strokeDasharray="4 6"/>
        <g transform="translate(94 55) rotate(42)">
            <path d="M-8 28q-2 14 9 27 11-16 7-26" fill="#ffcb64"/>
            <path d="M-3 30l3 11 3-10" strokeWidth="1.4"/>
            <path d="M-15-2q-18 9-16 33l21-14M15-3q19 10 16 33L10 17" fill="#74afff"/>
            <path d="M-12 20l1 9 23-1v-8" fill="#5387e6"/>
            <path d="M-13 21C-26-5-14-35 0-49 16-36 25-5 13 21Q0 24-13 21Z" fill="#fff"/>
            <path d="M4-44q17 37 0 65h9Q26-9 4-44Z" fill="#d6eaff" stroke="none"/>
            <path d="M-11-31Q-6-42 0-49 7-42 12-31Q-1-26-11-31Z" fill="#5088ed"/>
            <path d="M-13 16q13 3 27 0M-4 34l1 4M22 8l1 9" strokeWidth="1.6"/>
            <circle cy="-10" r="9" fill="#82d7ff"/>
            <path d="M-5-9q0-5 5-6" stroke="white" strokeWidth="3"/>
            <path d="M-16 30l-2 11m-4-8-1 14m39-16 1 12m5-14 1 8" strokeWidth="1.7"/>
        </g>
        <Spark x="59" y="21"/><Spark x="152" y="57" size=".85"/><Spark x="99" y="105" size=".6"/>
        <path d="M37 42l5 2m-1-4-2 6m95-38 4-4m2 12 8-3m-9 12 6 1M106 88l2 6" strokeWidth="2"/>
    </>;
}

function Bulb() {
    return <>
        <path d="M27 93q-21-22-4-26c17-5 19 13 7 12-16-1 4-24 24-16M131 75q7 16 24 12t10-14q-9-8-13 3t15 27"
            strokeDasharray="5 6" strokeWidth="1.6"/>
        <g transform="rotate(12 91 61)">
            <path d="M78 83C77 69 58 64 60 42c3-37 61-37 63 2 1 20-16 24-19 39Z" fill="#ffcd4d"/>
            <path d="M78 80c0-11-19-19-17-38 1-16 17-28 29-26-21 10-24 30-11 44q7 9 7 20" fill="#fff9cf" stroke="none"/>
            <path d="M70 43q1-14 16-19" stroke="white" strokeWidth="5"/>
            <path d="M78 85l2 13q13 7 22-1l2-16z" fill="white"/>
            <path d="M78 84q-1-9 24-6 5 1 3 6l-26 5q-5-2-1-5Zm2 5q-6 4 0 6l23-5q6-3 0-6M84 101q8 13 14-2" fill="#fff"/>
            <path d="M89 78c1-16-13-32-16-25-4 9 19 7 20-4 0-13-17 10 5 9 18-1 10-16 4-5-3 6-6 16-6 24" strokeWidth="2.1"/>
            <path d="M89 6l-1-5m-19 12-6-9M55 26l-10-9m5 27-14-3m16 20-10 6m73-53 4-10m10 18 10-9m-7 28 12-3m-12 21 11 5" strokeWidth="3.3"/>
        </g>
        <Spark x="46" y="89" size=".85"/><Spark x="38" y="23" size=".7"/><Spark x="157" y="38"/>
        <path d="M133 94l7 3m-2-5-3 8m-74 5 6-4m-8-6 5 1m33 15 4-4" strokeWidth="2"/>
    </>;
}

export function Sketch({project}) {
    return <svg aria-hidden="true" viewBox="0 0 184 116" fill="none" stroke="currentColor"
        strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.6">
        {project ? <Rocket/> : <Bulb/>}
    </svg>;
}

export function MarkerTray() {
    return <div className="pp-tray" aria-hidden="true">
        <span/><span/><span/>
    </div>;
}
