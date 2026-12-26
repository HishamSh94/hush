export default{async fetch(r,env){try{const {model,body}=await r.json();return Response.json(await env.AI.run(model,body))}catch(e){return Response.json({error:String(e)},{status:500})}}};
