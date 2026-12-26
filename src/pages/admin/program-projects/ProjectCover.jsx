// İzometrik çizimler ortak bir 2:1 ızgara üzerinde. Renk ve çizim proje durumundan bağımsız.
function Block({ x, y, width, depth = width, height, light = false }) {
    const w = width, d = depth, h = height;
    return <g transform={`translate(${x} ${y})`} strokeLinejoin="round" strokeWidth=".85">
        <path d={`M${-d} ${d/2}l${w} ${w/2}v${h}l${-w} ${-w/2}z`} fill={light ? 'var(--pale)' : 'var(--mid)'}/>
        <path d={`M${w} ${w/2}l${-d} ${d/2}v${h}l${d} ${-d/2}z`} fill={light ? 'var(--mid)' : 'var(--deep)'}/>
        <path d={`M0 0l${w} ${w/2}l${-d} ${d/2}l${-w} ${-w/2}z`} fill={light ? 'white' : 'var(--pale)'}/>
    </g>;
}

function Sheets() {
    return <>
        {[46, 31, 16].map(y => <Block key={y} x={123} y={y} width={75} depth={91} height={6} light={y===16}/>)}
        <g transform="matrix(1 .5 -1 .5 123 24)" stroke="none">
            <rect width="22" height="22" rx="2" fill="var(--mid)"/>
            <path d="M28 4H58M28 13H50M1 31H58M1 40H58M1 49H35" fill="none" stroke="currentColor" strokeWidth="3"/>
            <path d="M38 71h6V57h-6zm10 0h6V48h-6zm10 0h6V35h-6z" fill="var(--deep)"/>
        </g>
    </>;
}

function Frame() {
    return <>
        <Block x={118} y={57} width={70} depth={80} height={6} light/>
        {[0, 1].map(n => <g key={n} transform={`translate(${-61*n} ${30.5*n})`}>
            <Block x={118} y={11} width={7} height={51}/>
            <Block x={175} y={39.5} width={7} height={51}/>
            <path d="M115 17l61 31v44l-61-75v44l61-13" fill="none" strokeWidth="2.5"/>
            <Block x={118} y={9} width={64} depth={7} height={7} light/>
        </g>)}
        {[0, 28, 57].map(n => <Block key={n} x={118+n} y={6+n/2} width={7} depth={68} height={6}/>)}
        <path d="M50 67l61-30M83 79l61-30M144 115l61-31" fill="none" strokeDasharray="3 3"/>
    </>;
}

function Conveyor() {
    return <>
        {[0, 1].map(i => <g key={i} transform={`translate(${-107*i} ${53.5*i})`}>
            <Block x={149} y={40} width={7} height={18}/>
            <Block x={191} y={61} width={7} height={18}/>
        </g>)}
        <Block x={158} y={17} width={52} depth={139} height={13}/>
        <path d="M21 87L73 113L209 45" fill="none" stroke="white" strokeWidth="2"/>
        {Array.from({length: 16}, (_, i) =>
            <path key={i} d={`M${154-i*8.5} ${20+i*4.25}l48 24`} stroke="var(--mid)" strokeWidth="3"/>)}
        {[0, 1, 2].map(i => <g key={i} transform={`translate(${-44*i} ${22*i})`}>
            <Block x={150} y={5} width={33} height={24} light={i!==1}/>
            <path d="M133 14l33 16v9" stroke="var(--deep)" fill="none" strokeWidth="4"/>
            <path d="M122 28l8 4m-8 0l5 2.5" fill="none" strokeWidth="1.6"/>
        </g>)}
    </>;
}

function Crates() {
    return <>
        <Block x={116} y={50} width={85} height={5} light/>
        {[[116,23],[155,42.5],[77,42.5],[116,62],[116,13]].map(([x,y], i) =>
            <g key={i} transform={`translate(${x} ${y})`}>
                <Block x={0} y={0} width={36} height={34} light={i===2 || i===4}/>
                <path d="M-18 9l36 18v11" stroke="var(--deep)" strokeWidth="6" fill="none"/>
                <path d="M-29 36l11 5.5m-11-1l6 3" fill="none" strokeWidth="2"/>
            </g>)}
    </>;
}

function Chart() {
    return <>
        <Block x={135} y={55} width={48} depth={116} height={7} light/>
        {[65, 44, 54, 22].map((height,i) =>
            <Block key={i} x={135-i*28} y={68+i*14-height} width={22} height={height} light={i===1}/>)}
        <path d="M11 90L48 45L82 50L133 5m-19-1l20 1-6 16" stroke="currentColor" fill="none" strokeWidth="3.5"/>
    </>;
}

function Panels() {
    return <>
        {[0, 1, 2].map(i => <g key={i} transform={`matrix(1 -.5 0 1 ${37+i*25} ${54+i*12.5})`}>
            <rect width="106" height="67" rx="5" fill={i===2 ? 'white' : 'var(--mid)'}/>
            <path d="M0 13H106" strokeWidth="1.4"/>
            <path d="M7 7h2m3 0h2m3 0h2" strokeWidth="3"/>
            <path d="M10 22H36V57H10ZM43 22H96V36H43ZM43 42H65V57H43Z" fill="var(--pale)"/>
            <path d="M71 44h25m-25 6h25m-25 6h17" strokeWidth="2"/>
        </g>)}
    </>;
}

const subjects = [
    [/çizim|tasarım|arşiv|ekran|arayüz/, Panels],
    [/teklif|belge|doküman|sözleşme|fatura/, Sheets],
    [/saha|şantiye|yapı|inşaat/, Frame],
    [/üretim|atölye|imalat|fabrika/, Conveyor],
    [/depo|stok|envanter|sevkiyat|lojistik/, Crates],
    [/analiz|bütçe|finans|rapor|tüketim/, Chart],
];

export default function ProjectCover({ id, title = '' }) {
    const topic = subjects.findIndex(([pattern]) => pattern.test(title.toLocaleLowerCase('tr-TR')));
    const index = topic < 0 ? id % subjects.length : topic;
    const Drawing = subjects[index][1];
    return <span className="pp-cover" data-drawing={index} aria-hidden="true">
        <svg viewBox="0 0 232 146" fill="none" stroke="currentColor">
            <g strokeWidth="1" opacity=".32">
                <path d="M-85 32l288 144M-12 5l263 131M48-15l225 112M-120 168L250-17M10 176L290 36M60 183L289 69"/>
                <path strokeDasharray="3 4" d="M32 21V133M209 8V115M-86 64H241"/>
                <path d="M27 21h10m-5-5v10m172 86h10m-5-5v10M21 122h10m-5-5v10" strokeWidth="1.5"/>
            </g>
            <path d="M25 89l94-47 107 54-94 47z" stroke="none" fill="currentColor" opacity=".12"/>
            <g transform="translate(10 6) scale(.91)"><Drawing/></g>
        </svg>
    </span>;
}
