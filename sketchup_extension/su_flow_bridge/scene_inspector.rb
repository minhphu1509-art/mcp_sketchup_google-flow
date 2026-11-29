# frozen_string_literal: true

module SuFlowBridge
  module SceneInspector
    INCH_TO_METER = 0.0254

    module_function

    def ping
      model = Sketchup.active_model
      {
        connected: true,
        sketchupVersion: Sketchup.version,
        modelName: model_title(model),
        modelPath: model ? model.path : '',
        sceneCount: model ? model.pages.count : 0
      }
    end

    def inspect_scene
      model = Sketchup.active_model
      raise 'No active SketchUp model open' unless model

      view = model.active_view
      camera = view.camera
      pages = model.pages
      bounds = model.bounds
      shadow_info = model.shadow_info

      {
        modelName: model_title(model),
        activeScene: pages.selected_page ? pages.selected_page.name : nil,
        scenes: pages.map(&:name),
        camera: {
          eye: point_to_meters(camera.eye),
          target: point_to_meters(camera.target),
          up: [camera.up.x.round(4), camera.up.y.round(4), camera.up.z.round(4)],
          fov: camera.perspective? ? camera.fov.round(2) : 0.0,
          perspective: camera.perspective?,
          aspectRatio: camera.aspect_ratio.to_f.round(4)
        },
        materials: model.materials.map(&:display_name).uniq.first(60),
        shadows: {
          displayShadows: Boolean(shadow_info['DisplayShadows']),
          shadowTime: shadow_info['ShadowTime'] ? shadow_info['ShadowTime'].to_s : nil,
          northAngle: shadow_info['NorthAngle'] ? shadow_info['NorthAngle'].to_f.round(2) : nil
        },
        boundsMeters: {
          width: (bounds.width.to_f * INCH_TO_METER).round(2),
          depth: (bounds.depth.to_f * INCH_TO_METER).round(2),
          height: (bounds.height.to_f * INCH_TO_METER).round(2)
        }
      }
    end

    def set_scene(scene_name)
      model = Sketchup.active_model
      raise 'No active SketchUp model open' unless model
      raise ArgumentError, 'scene_name is required' if scene_name.nil? || scene_name.to_s.strip.empty?

      page = model.pages[scene_name.to_s]
      raise ArgumentError, "Scene not found: #{scene_name}" unless page

      previous_transition = model.options['PageOptions']['ShowTransition']
      begin
        model.options['PageOptions']['ShowTransition'] = false
        model.pages.selected_page = page
        model.active_view.refresh
      ensure
        model.options['PageOptions']['ShowTransition'] = previous_transition
      end

      { sceneName: page.name, applied: true }
    end

    def set_camera(params)
      model = Sketchup.active_model
      raise 'No active SketchUp model open' unless model

      view = model.active_view
      eye_m = params['eye']
      target_m = params['target']
      up_vec = params['up'] || [0, 0, 1]
      fov = params['fov']

      if eye_m.is_a?(Array) && eye_m.length == 3 && target_m.is_a?(Array) && target_m.length == 3
        # Accept meters (default) or millimeters if units == 'mm'
        scale = params['units'].to_s == 'mm' ? 1.0 / 25.4 : 1.0 / INCH_TO_METER
        eye_pt = Geom::Point3d.new(eye_m[0].to_f * scale, eye_m[1].to_f * scale, eye_m[2].to_f * scale)
        target_pt = Geom::Point3d.new(target_m[0].to_f * scale, target_m[1].to_f * scale, target_m[2].to_f * scale)
        up = Geom::Vector3d.new(up_vec[0].to_f, up_vec[1].to_f, up_vec[2].to_f)
        cam = Sketchup::Camera.new(eye_pt, target_pt, up)
        cam.perspective = params.key?('perspective') ? !!params['perspective'] : true
        cam.fov = fov.to_f.clamp(10.0, 120.0) if fov && cam.perspective?
        view.camera = cam
      end

      view.zoom_extents if params['zoom_extents']
      view.refresh
      inspect_scene[:camera]
    end

    def model_title(model)
      return 'Untitled' unless model

      title = model.title.to_s.strip
      title.empty? ? 'Untitled' : title
    end

    def point_to_meters(pt)
      [
        (pt.x.to_f * INCH_TO_METER).round(3),
        (pt.y.to_f * INCH_TO_METER).round(3),
        (pt.z.to_f * INCH_TO_METER).round(3)
      ]
    end

    def Boolean(value)
      !!value
    end
  end
end
