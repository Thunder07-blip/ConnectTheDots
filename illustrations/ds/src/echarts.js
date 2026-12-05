import * as echarts from 'echarts';
const DS = window.DS;
document.getElementById('root').innerHTML='<div id="c" style="height:560px"></div><p class="caption">Hover a word. Words that mean similar things sit near each other, which is the whole idea of an embedding space.</p>';
const groups={ Animals:{c:DS.op,w:[['cat',2.1,3.0],['dog',2.6,2.6],['horse',3.1,3.5],['lion',1.5,3.6],['mouse',2.0,2.2]]}, Royalty:{c:DS.vector,w:[['king',7.2,7.0],['queen',7.8,7.4],['prince',6.6,6.5],['crown',7.4,6.1]]}, Tech:{c:DS.token,w:[['GPU',7.0,1.6],['model',6.1,2.2],['tensor',6.8,2.9],['neuron',5.6,1.5],['token',6.3,3.3]]}, Food:{c:DS.weight,w:[['bread',1.4,7.1],['rice',2.3,7.7],['pasta',1.8,6.3],['apple',2.9,6.7]]} };
const chart=echarts.init(document.getElementById('c'),null,{renderer:'canvas'});
chart.setOption({ backgroundColor:'transparent', textStyle:{fontFamily:DS.font}, animationDuration:900, animationEasing:'cubicOut',
  tooltip:{ backgroundColor:DS.surface2, borderColor:DS.border, textStyle:{color:DS.text}, formatter:p=>`<b>${p.data[2]}</b><br/>${p.seriesName}` },
  legend:{ top:6, textStyle:{color:DS.muted}, icon:'circle' }, grid:{left:30,right:30,top:50,bottom:30},
  xAxis:{ show:false, min:0, max:10 }, yAxis:{ show:false, min:0, max:10 },
  series:Object.entries(groups).map(([name,g])=>({ name, type:'scatter', symbolSize:26, itemStyle:{ color:g.c+'cc', borderColor:g.c, borderWidth:2, shadowBlur:18, shadowColor:g.c+'66' },
    label:{ show:true, position:'bottom', formatter:p=>p.data[2], color:DS.text, fontSize:12, distance:8 }, emphasis:{ scale:1.5, itemStyle:{ borderColor:'#fff' } }, data:g.w.map(([w,x,y])=>[x,y,w]) })) });
addEventListener('resize',()=>chart.resize());
