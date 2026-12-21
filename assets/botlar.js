function dil(d){document.documentElement.lang=d;document.getElementById('tr').classList.toggle('aktif',d==='tr');document.getElementById('en').classList.toggle('aktif',d==='en');}
document.getElementById('tr').addEventListener('click',()=>dil('tr'));
document.getElementById('en').addEventListener('click',()=>dil('en'));
document.getElementById('test-formu').addEventListener('submit',e=>{e.preventDefault();document.getElementById('yakinda').hidden=false;});
if((navigator.language||'').slice(0,2)!=='tr')dil('en');
